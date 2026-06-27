"""
Trade execution service — handles signal execution, P&L calculation, and holding updates.
"""
import logging
from datetime import datetime

from sqlalchemy.orm import Session

from app.models.trading import TradeSignal, TradeRecord
from app.models.fund import Fund
from app.models.holding import Holding
from app.services.eastmoney import get_fund_estimate

logger = logging.getLogger("trade_service")


def execute_trade(
    db: Session,
    signal_id: int,
    is_simulated: bool = True,
    notes: str | None = None,
) -> TradeRecord | None:
    """
    Execute a trade from a signal.

    - Simulated (is_simulated=True): Creates a TradeRecord without modifying Holdings.
    - Real (is_simulated=False): Creates TradeRecord AND updates Holding shares.

    Returns the created TradeRecord or None if signal not found / already executed.
    """
    signal = db.query(TradeSignal).filter(TradeSignal.id == signal_id).first()
    if not signal:
        logger.warning(f"Signal {signal_id} not found")
        return None

    if signal.status != "pending":
        logger.warning(f"Signal {signal_id} already {signal.status}")
        return None

    # Get current price
    est = get_fund_estimate(signal.fund_code)
    price = float(est.get("best_nav", est.get("current_nav", signal.signal_price))) if est else float(signal.signal_price)

    # Determine shares and amount
    fund = db.query(Fund).filter(Fund.code == signal.fund_code).first()
    holding = db.query(Holding).filter(Holding.fund_code == signal.fund_code).first()

    if signal.signal_type == "buy":
        # For buy: use a default investment amount (10,000 CNY) or from existing holding
        amount = 10000.0
        if holding:
            amount = float(holding.amount)
        shares = round(amount / price, 4)
    else:
        # For sell: use existing holding shares
        if holding:
            shares = float(holding.shares)
            amount = round(shares * price, 2)
        else:
            shares = 0
            amount = 0

    # Create trade record
    trade = TradeRecord(
        fund_code=signal.fund_code,
        signal_id=signal.id,
        trade_type=signal.signal_type,
        price=price,
        shares=shares,
        amount=amount,
        pnl=0.0,
        pnl_pct=0.0,
        is_simulated=is_simulated,
        notes=notes or f"从信号 #{signal.id} 执行",
    )
    db.add(trade)

    # Mark signal as executed
    signal.status = "executed"
    signal.executed_at = datetime.now()

    # Real trade: update holding
    if not is_simulated and holding:
        if signal.signal_type == "buy":
            # Weighted average cost
            old_amount = float(holding.amount)
            old_shares = float(holding.shares)
            new_amount = old_amount + amount
            new_shares = old_shares + shares
            holding.amount = round(new_amount, 2)
            holding.shares = round(new_shares, 4)
            holding.purchase_nav = round(new_amount / new_shares, 4) if new_shares > 0 else holding.purchase_nav
        elif signal.signal_type == "sell":
            old_shares = float(holding.shares)
            new_shares = old_shares - shares
            if new_shares <= 0:
                # Fully sold — mark as zero (could also delete)
                holding.shares = 0
                holding.amount = 0
            else:
                holding.shares = round(new_shares, 4)
                holding.amount = round(new_shares * float(holding.purchase_nav), 2)

        # Calculate realized P&L for this trade
        if holding.purchase_nav:
            trade_pnl = round((price - float(holding.purchase_nav)) * shares, 2)
            trade.pnl = trade_pnl
            trade.pnl_pct = round((price - float(holding.purchase_nav)) / float(holding.purchase_nav) * 100, 2)

    db.commit()
    db.refresh(trade)

    kind = "模拟" if is_simulated else "真实"
    logger.info(f"Trade executed [{kind}]: {signal.signal_type} {signal.fund_code} {shares}份 @ {price:.4f}")
    return trade


def calculate_trade_pnl(db: Session, trade: TradeRecord) -> tuple[float, float]:
    """
    Calculate current P&L for a trade using mark-to-market with latest NAV.
    Returns (pnl_amount, pnl_pct).
    """
    est = get_fund_estimate(trade.fund_code)
    if not est:
        return (float(trade.pnl or 0), float(trade.pnl_pct or 0))

    current_nav = est.get("best_nav", est.get("current_nav", float(trade.price)))

    if trade.trade_type == "buy":
        pnl = round((current_nav - float(trade.price)) * float(trade.shares), 2)
        pnl_pct = round((current_nav - float(trade.price)) / float(trade.price) * 100, 2)
    else:
        # For sell trades, P&L is relative to purchase (already calculated at execution)
        pnl = float(trade.pnl or 0)
        pnl_pct = float(trade.pnl_pct or 0)

    return pnl, pnl_pct


def recalculate_all_simulated_pnl(db: Session) -> int:
    """
    Recalculate mark-to-market P&L for all simulated buy trades.
    Returns count of updated trades.
    """
    trades = (
        db.query(TradeRecord)
        .filter(
            TradeRecord.is_simulated == True,
            TradeRecord.trade_type == "buy",
        )
        .all()
    )

    updated = 0
    for trade in trades:
        pnl, pnl_pct = calculate_trade_pnl(db, trade)
        if abs(float(trade.pnl or 0) - pnl) > 0.01:
            trade.pnl = round(pnl, 2)
            trade.pnl_pct = round(pnl_pct, 2)
            updated += 1

    if updated:
        db.commit()
    logger.info(f"Recalculated P&L for {updated}/{len(trades)} simulated trades")
    return updated


def ignore_signal(db: Session, signal_id: int) -> TradeSignal | None:
    """Mark a signal as ignored."""
    signal = db.query(TradeSignal).filter(TradeSignal.id == signal_id).first()
    if not signal:
        return None
    signal.status = "ignored"
    db.commit()
    return signal
