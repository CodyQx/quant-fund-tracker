"""Trading API endpoints — strategies, signals, trades."""
import json
import logging
from datetime import datetime, date as date_type, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc, func

from app.database import get_db
from app.models.trading import TradingStrategy, TradeSignal, TradeRecord
from app.models.fund import Fund
from app.schemas.trading import (
    StrategyCreate, StrategyUpdate, StrategyResponse, StrategyListResponse,
    SignalResponse, SignalListResponse, ExecuteSignalRequest, SignalStatsResponse,
    TradeResponse, TradeListResponse, TradeStatsResponse,
)
from app.services.strategy_engine import evaluate_all_strategies, evaluate_strategy
from app.services.trade_service import execute_trade, ignore_signal, recalculate_all_simulated_pnl

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["trading"])


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _expire_old_signals(db: Session, days: int = 7):
    """Auto-expire pending signals older than `days` days."""
    cutoff = datetime.now() - timedelta(days=days)
    expired = (
        db.query(TradeSignal)
        .filter(
            TradeSignal.status == "pending",
            TradeSignal.created_at < cutoff,
        )
        .update({"status": "expired"})
    )
    if expired:
        db.commit()
        logger.info(f"Auto-expired {expired} old signals")

def _enrich_strategy(db: Session, s: TradingStrategy) -> StrategyResponse:
    """Add fund_name, signal_count, last_signal_at to a strategy response."""
    fund = db.query(Fund).filter(Fund.code == s.fund_code).first()
    total = db.query(TradeSignal).filter(TradeSignal.strategy_id == s.id).count()
    last_sig = (
        db.query(TradeSignal)
        .filter(TradeSignal.strategy_id == s.id)
        .order_by(desc(TradeSignal.created_at))
        .first()
    )

    params = {}
    try:
        params = json.loads(s.parameters) if isinstance(s.parameters, str) else s.parameters
    except (json.JSONDecodeError, TypeError):
        pass

    return StrategyResponse(
        id=s.id,
        name=s.name,
        fund_code=s.fund_code,
        fund_name=fund.name if fund else None,
        strategy_type=s.strategy_type,
        parameters=params,
        is_active=s.is_active,
        cooldown_days=s.cooldown_days,
        created_at=s.created_at.isoformat() if s.created_at else None,
        updated_at=s.updated_at.isoformat() if s.updated_at else None,
        signal_count=total,
        last_signal_at=last_sig.created_at.isoformat() if last_sig and last_sig.created_at else None,
    )


def _enrich_signal(db: Session, sig: TradeSignal) -> SignalResponse:
    """Add fund_name, strategy_name to a signal response."""
    fund = db.query(Fund).filter(Fund.code == sig.fund_code).first()
    strategy = db.query(TradingStrategy).filter(TradingStrategy.id == sig.strategy_id).first()
    return SignalResponse(
        id=sig.id,
        fund_code=sig.fund_code,
        fund_name=fund.name if fund else None,
        strategy_id=sig.strategy_id,
        strategy_name=strategy.name if strategy else None,
        strategy_type=strategy.strategy_type if strategy else None,
        signal_type=sig.signal_type,
        signal_price=float(sig.signal_price),
        reason=sig.reason,
        confidence=sig.confidence,
        status=sig.status,
        created_at=sig.created_at.isoformat() if sig.created_at else None,
        executed_at=sig.executed_at.isoformat() if sig.executed_at else None,
        notes=sig.notes,
    )


def _enrich_trade(db: Session, t: TradeRecord) -> TradeResponse:
    """Add fund_name to a trade response."""
    fund = db.query(Fund).filter(Fund.code == t.fund_code).first()
    return TradeResponse(
        id=t.id,
        fund_code=t.fund_code,
        fund_name=fund.name if fund else None,
        signal_id=t.signal_id,
        trade_type=t.trade_type,
        price=float(t.price),
        shares=float(t.shares),
        amount=float(t.amount),
        pnl=float(t.pnl) if t.pnl is not None else None,
        pnl_pct=float(t.pnl_pct) if t.pnl_pct is not None else None,
        is_simulated=t.is_simulated,
        notes=t.notes,
        executed_at=t.executed_at.isoformat() if t.executed_at else None,
    )


# ---------------------------------------------------------------------------
# Strategy CRUD
# ---------------------------------------------------------------------------

@router.get("/strategies", response_model=StrategyListResponse)
def list_strategies(
    fund_code: str = Query(None),
    strategy_type: str = Query(None),
    is_active: bool = Query(None),
    db: Session = Depends(get_db),
):
    """List all trading strategies, optionally filtered."""
    q = db.query(TradingStrategy)
    if fund_code:
        q = q.filter(TradingStrategy.fund_code == fund_code)
    if strategy_type:
        q = q.filter(TradingStrategy.strategy_type == strategy_type)
    if is_active is not None:
        q = q.filter(TradingStrategy.is_active == is_active)
    strategies = q.order_by(desc(TradingStrategy.created_at)).all()

    return StrategyListResponse(
        strategies=[_enrich_strategy(db, s) for s in strategies],
        count=len(strategies),
    )


@router.post("/strategies", response_model=StrategyResponse, status_code=201)
def create_strategy(data: StrategyCreate, db: Session = Depends(get_db)):
    """Create a new trading strategy."""
    # Validate parameters based on strategy_type
    if data.strategy_type == "ma_crossover":
        if "short_period" not in data.parameters or "long_period" not in data.parameters:
            raise HTTPException(400, "MA crossover requires short_period and long_period")
    elif data.strategy_type in ("take_profit", "stop_loss"):
        key = "profit_threshold_pct" if data.strategy_type == "take_profit" else "loss_threshold_pct"
        if key not in data.parameters:
            raise HTTPException(400, f"{data.strategy_type} requires {key}")
    elif data.strategy_type == "ai_signal":
        if "min_confidence" not in data.parameters:
            data.parameters["min_confidence"] = "medium"

    strategy = TradingStrategy(
        name=data.name,
        fund_code=data.fund_code,
        strategy_type=data.strategy_type,
        parameters=json.dumps(data.parameters),
        is_active=data.is_active,
        cooldown_days=data.cooldown_days,
    )
    db.add(strategy)
    db.commit()
    db.refresh(strategy)
    return _enrich_strategy(db, strategy)


@router.get("/strategies/{strategy_id}", response_model=StrategyResponse)
def get_strategy(strategy_id: int, db: Session = Depends(get_db)):
    """Get a single strategy by ID."""
    s = db.query(TradingStrategy).filter(TradingStrategy.id == strategy_id).first()
    if not s:
        raise HTTPException(404, "策略不存在")
    return _enrich_strategy(db, s)


@router.put("/strategies/{strategy_id}", response_model=StrategyResponse)
def update_strategy(strategy_id: int, data: StrategyUpdate, db: Session = Depends(get_db)):
    """Update a strategy."""
    s = db.query(TradingStrategy).filter(TradingStrategy.id == strategy_id).first()
    if not s:
        raise HTTPException(404, "策略不存在")

    update_data = data.model_dump(exclude_unset=True)
    if "parameters" in update_data and update_data["parameters"]:
        update_data["parameters"] = json.dumps(update_data["parameters"])

    for key, val in update_data.items():
        setattr(s, key, val)

    db.commit()
    db.refresh(s)
    return _enrich_strategy(db, s)


@router.delete("/strategies/{strategy_id}", status_code=204)
def delete_strategy(strategy_id: int, db: Session = Depends(get_db)):
    """Delete a strategy."""
    s = db.query(TradingStrategy).filter(TradingStrategy.id == strategy_id).first()
    if not s:
        raise HTTPException(404, "策略不存在")
    db.delete(s)
    db.commit()


@router.post("/strategies/{strategy_id}/evaluate", response_model=SignalResponse)
def evaluate_single_strategy(strategy_id: int, db: Session = Depends(get_db)):
    """Manually evaluate a single strategy and return the signal if any."""
    s = db.query(TradingStrategy).filter(TradingStrategy.id == strategy_id).first()
    if not s:
        raise HTTPException(404, "策略不存在")

    signal = evaluate_strategy(s, db)
    if signal:
        db.commit()
        return _enrich_signal(db, signal)
    raise HTTPException(200, "策略条件未触发，无信号生成")


# ---------------------------------------------------------------------------
# Signal endpoints
# ---------------------------------------------------------------------------

@router.get("/signals", response_model=SignalListResponse)
def list_signals(
    fund_code: str = Query(None),
    status: str = Query(None),
    signal_type: str = Query(None),
    strategy_id: int = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    """List trading signals with optional filters. Auto-expires pending signals older than 7 days."""
    # Auto-expire old pending signals
    _expire_old_signals(db)

    q = db.query(TradeSignal)
    if fund_code:
        q = q.filter(TradeSignal.fund_code == fund_code)
    if status:
        q = q.filter(TradeSignal.status == status)
    if signal_type:
        q = q.filter(TradeSignal.signal_type == signal_type)
    if strategy_id:
        q = q.filter(TradeSignal.strategy_id == strategy_id)

    total = q.count()
    signals = q.order_by(desc(TradeSignal.created_at)).offset(offset).limit(limit).all()

    return SignalListResponse(
        signals=[_enrich_signal(db, sig) for sig in signals],
        count=total,
    )


@router.get("/signals/pending", response_model=SignalListResponse)
def list_pending_signals(db: Session = Depends(get_db)):
    """List all pending (unexecuted) signals."""
    signals = (
        db.query(TradeSignal)
        .filter(TradeSignal.status == "pending")
        .order_by(desc(TradeSignal.created_at))
        .all()
    )
    return SignalListResponse(
        signals=[_enrich_signal(db, sig) for sig in signals],
        count=len(signals),
    )


@router.post("/signals/generate", response_model=SignalListResponse)
def generate_signals(db: Session = Depends(get_db)):
    """Run all active strategies and generate new signals."""
    new_signals = evaluate_all_strategies(db)
    return SignalListResponse(
        signals=[_enrich_signal(db, sig) for sig in new_signals],
        count=len(new_signals),
    )


@router.get("/signals/stats", response_model=SignalStatsResponse)
def signal_stats(db: Session = Depends(get_db)):
    """Get signal statistics."""
    all_sigs = db.query(TradeSignal).all()
    by_status = {"pending": 0, "executed": 0, "ignored": 0, "expired": 0}
    by_type = {"buy": 0, "sell": 0}

    for sig in all_sigs:
        by_status[sig.status] = by_status.get(sig.status, 0) + 1
        by_type[sig.signal_type] = by_type.get(sig.signal_type, 0) + 1

    return SignalStatsResponse(
        total_signals=len(all_sigs),
        pending=by_status["pending"],
        executed=by_status["executed"],
        ignored=by_status["ignored"],
        expired=by_status["expired"],
        by_type=by_type,
    )


@router.post("/signals/{signal_id}/execute", response_model=TradeResponse)
def execute_signal_endpoint(
    signal_id: int,
    req: ExecuteSignalRequest = ExecuteSignalRequest(),
    db: Session = Depends(get_db),
):
    """Execute a signal — create a trade record (simulated or real)."""
    trade = execute_trade(db, signal_id, is_simulated=req.is_simulated, notes=req.notes)
    if not trade:
        raise HTTPException(404, "信号不存在或已执行")
    return _enrich_trade(db, trade)


@router.post("/signals/{signal_id}/ignore", response_model=SignalResponse)
def ignore_signal_endpoint(signal_id: int, db: Session = Depends(get_db)):
    """Mark a signal as ignored."""
    sig = ignore_signal(db, signal_id)
    if not sig:
        raise HTTPException(404, "信号不存在")
    return _enrich_signal(db, sig)


# ---------------------------------------------------------------------------
# Trade endpoints
# ---------------------------------------------------------------------------

@router.get("/trades", response_model=TradeListResponse)
def list_trades(
    fund_code: str = Query(None),
    trade_type: str = Query(None),
    is_simulated: bool = Query(None),
    start_date: str = Query(None),
    end_date: str = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    """List trade records with optional filters."""
    q = db.query(TradeRecord)
    if fund_code:
        q = q.filter(TradeRecord.fund_code == fund_code)
    if trade_type:
        q = q.filter(TradeRecord.trade_type == trade_type)
    if is_simulated is not None:
        q = q.filter(TradeRecord.is_simulated == is_simulated)
    if start_date:
        q = q.filter(TradeRecord.executed_at >= start_date)
    if end_date:
        q = q.filter(TradeRecord.executed_at <= end_date + " 23:59:59")

    total = q.count()
    trades = q.order_by(desc(TradeRecord.executed_at)).offset(offset).limit(limit).all()

    return TradeListResponse(
        trades=[_enrich_trade(db, t) for t in trades],
        count=total,
    )


@router.get("/trades/stats", response_model=TradeStatsResponse)
def trade_stats(db: Session = Depends(get_db)):
    """Get trade performance statistics."""
    all_trades = db.query(TradeRecord).all()

    total = len(all_trades)
    buys = sum(1 for t in all_trades if t.trade_type == "buy")
    sells = sum(1 for t in all_trades if t.trade_type == "sell")
    sim = sum(1 for t in all_trades if t.is_simulated)
    real = total - sim
    total_pnl = sum(float(t.pnl or 0) for t in all_trades)
    wins = sum(1 for t in all_trades if float(t.pnl or 0) > 0)
    losses = sum(1 for t in all_trades if float(t.pnl or 0) < 0)
    win_rate = round(wins / (wins + losses) * 100, 1) if (wins + losses) > 0 else 0.0

    return TradeStatsResponse(
        total_trades=total,
        total_buys=buys,
        total_sells=sells,
        simulated_trades=sim,
        real_trades=real,
        total_pnl=round(total_pnl, 2),
        win_count=wins,
        loss_count=losses,
        win_rate=win_rate,
    )


@router.post("/trades/simulated/recalculate-pnl")
def recalculate_pnl(db: Session = Depends(get_db)):
    """Recalculate mark-to-market P&L for all simulated trades."""
    updated = recalculate_all_simulated_pnl(db)
    return {"status": "ok", "updated": updated}
