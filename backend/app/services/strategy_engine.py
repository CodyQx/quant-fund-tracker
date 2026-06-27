"""
Strategy engine — evaluates trading strategies and generates buy/sell signals.
"""
import json
import logging
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app.models.trading import TradingStrategy, TradeSignal
from app.models.fund import Fund
from app.models.holding import Holding
from app.models.nav_history import NavHistory
from app.services.eastmoney import get_fund_estimate

logger = logging.getLogger("strategy_engine")


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _has_recent_signal(
    db: Session, fund_code: str, strategy_id: int, signal_type: str, cooldown_days: int,
) -> bool:
    """Check if a same-direction signal already exists within the cooldown window."""
    cutoff = datetime.now() - timedelta(days=cooldown_days)
    existing = (
        db.query(TradeSignal)
        .filter(
            TradeSignal.fund_code == fund_code,
            TradeSignal.strategy_id == strategy_id,
            TradeSignal.signal_type == signal_type,
            TradeSignal.created_at >= cutoff,
        )
        .first()
    )
    return existing is not None


def _get_nav_history(db: Session, fund_code: str, days: int = 90) -> list[float]:
    """Fetch recent NAV values for a fund as a plain float list (oldest→newest)."""
    rows = (
        db.query(NavHistory)
        .filter(NavHistory.fund_code == fund_code)
        .order_by(NavHistory.date.asc())
        .limit(days)
        .all()
    )
    return [float(r.nav) for r in rows if r.nav]


def _get_latest_nav(fund_code: str) -> float | None:
    """Get the best available NAV (estimate during trading, confirmed otherwise)."""
    est = get_fund_estimate(fund_code)
    if est:
        return est.get("best_nav") or est.get("current_nav")
    return None


def _create_signal(
    db: Session,
    strategy: TradingStrategy,
    signal_type: str,
    price: float,
    reason: str,
    confidence: str = "medium",
) -> TradeSignal:
    """Create and flush a TradeSignal to the DB."""
    signal = TradeSignal(
        fund_code=strategy.fund_code,
        strategy_id=strategy.id,
        signal_type=signal_type,
        signal_price=price,
        reason=reason,
        confidence=confidence,
        status="pending",
    )
    db.add(signal)
    db.flush()
    logger.info(f"Signal created: {signal_type} {strategy.fund_code} @ {price:.4f} — {reason}")
    return signal


# ---------------------------------------------------------------------------
# Strategy evaluators
# ---------------------------------------------------------------------------

def _evaluate_ma_crossover(strategy: TradingStrategy, db: Session) -> TradeSignal | None:
    """Evaluate Moving Average crossover strategy (Golden Cross / Death Cross)."""
    try:
        params = json.loads(strategy.parameters)
    except (json.JSONDecodeError, TypeError):
        logger.warning(f"Invalid parameters JSON for strategy {strategy.id}")
        return None

    short_period = int(params.get("short_period", 5))
    long_period = int(params.get("long_period", 20))

    if short_period >= long_period:
        return None

    nav_list = _get_nav_history(db, strategy.fund_code, days=max(long_period + 5, 60))
    if len(nav_list) < long_period + 1:
        logger.info(f"Not enough NAV data for MA crossover on {strategy.fund_code}")
        return None

    # Compute SMAs
    from app.services.prediction import compute_sma
    sma_data = compute_sma(nav_list, [short_period, long_period])

    # Need at least 2 data points with both SMAs to detect crossover
    key_short = f"sma_{short_period}"
    key_long = f"sma_{long_period}"

    valid = [d for d in sma_data if d.get(key_short) and d.get(key_long)]
    if len(valid) < 2:
        return None

    prev_short = valid[-2][key_short]
    prev_long = valid[-2][key_long]
    curr_short = valid[-1][key_short]
    curr_long = valid[-1][key_long]

    # Golden Cross: short MA crosses ABOVE long MA
    if prev_short <= prev_long and curr_short > curr_long:
        if _has_recent_signal(db, strategy.fund_code, strategy.id, "buy", strategy.cooldown_days):
            return None
        price = _get_latest_nav(strategy.fund_code) or nav_list[-1]
        return _create_signal(
            db, strategy, "buy", price,
            f"金叉信号: MA{short_period}({curr_short:.4f}) 上穿 MA{long_period}({curr_long:.4f})",
            confidence="medium",
        )

    # Death Cross: short MA crosses BELOW long MA
    if prev_short >= prev_long and curr_short < curr_long:
        if _has_recent_signal(db, strategy.fund_code, strategy.id, "sell", strategy.cooldown_days):
            return None
        price = _get_latest_nav(strategy.fund_code) or nav_list[-1]
        return _create_signal(
            db, strategy, "sell", price,
            f"死叉信号: MA{short_period}({curr_short:.4f}) 下穿 MA{long_period}({curr_long:.4f})",
            confidence="medium",
        )

    return None


def _evaluate_take_profit(strategy: TradingStrategy, db: Session) -> TradeSignal | None:
    """Evaluate take-profit strategy: sell when P&L% reaches threshold."""
    try:
        params = json.loads(strategy.parameters)
    except (json.JSONDecodeError, TypeError):
        return None

    threshold = float(params.get("profit_threshold_pct", 10.0))

    holding = db.query(Holding).filter(Holding.fund_code == strategy.fund_code).first()
    if not holding:
        return None

    from app.services.portfolio import calculate_holding_pnl
    estimate = get_fund_estimate(strategy.fund_code)
    fund = db.query(Fund).filter(Fund.code == strategy.fund_code).first()
    pnl_data = calculate_holding_pnl(db, holding, fund=fund, estimate=estimate)

    if pnl_data.pnl_pct is None or pnl_data.pnl_pct < threshold:
        return None

    if _has_recent_signal(db, strategy.fund_code, strategy.id, "sell", strategy.cooldown_days):
        return None

    price = pnl_data.current_nav or _get_latest_nav(strategy.fund_code) or 0
    return _create_signal(
        db, strategy, "sell", price,
        f"止盈触发: 收益率 {pnl_data.pnl_pct:+.2f}% >= 目标 {threshold}%",
        confidence="high",
    )


def _evaluate_stop_loss(strategy: TradingStrategy, db: Session) -> TradeSignal | None:
    """Evaluate stop-loss strategy: sell when P&L% drops below (negative) threshold."""
    try:
        params = json.loads(strategy.parameters)
    except (json.JSONDecodeError, TypeError):
        return None

    threshold = float(params.get("loss_threshold_pct", -5.0))  # negative value expected

    holding = db.query(Holding).filter(Holding.fund_code == strategy.fund_code).first()
    if not holding:
        return None

    from app.services.portfolio import calculate_holding_pnl
    estimate = get_fund_estimate(strategy.fund_code)
    fund = db.query(Fund).filter(Fund.code == strategy.fund_code).first()
    pnl_data = calculate_holding_pnl(db, holding, fund=fund, estimate=estimate)

    if pnl_data.pnl_pct is None or pnl_data.pnl_pct > threshold:
        return None

    if _has_recent_signal(db, strategy.fund_code, strategy.id, "sell", strategy.cooldown_days):
        return None

    price = pnl_data.current_nav or _get_latest_nav(strategy.fund_code) or 0
    return _create_signal(
        db, strategy, "sell", price,
        f"止损触发: 收益率 {pnl_data.pnl_pct:+.2f}% <= 阈值 {threshold}%",
        confidence="high",
    )


def _evaluate_ai_signal(strategy: TradingStrategy, db: Session) -> TradeSignal | None:
    """Evaluate AI-based signal strategy: use AI analysis recommendation."""
    try:
        params = json.loads(strategy.parameters)
    except (json.JSONDecodeError, TypeError):
        return None

    min_confidence = params.get("min_confidence", "medium")
    confidence_order = {"low": 0, "medium": 1, "high": 2}
    min_level = confidence_order.get(min_confidence, 1)

    # Check AI cache first
    import asyncio
    from app.services.scheduler import prediction_cache

    cache_key = f"ai_{strategy.fund_code}"
    cached = prediction_cache.get(cache_key)

    if not cached:
        # Run AI analysis synchronously (this may take a few seconds)
        logger.info(f"Running AI analysis for {strategy.fund_code}...")
        try:
            from app.services.ai_service import SYSTEM_PROMPT_FUND, _build_fund_prompt, _parse_fund_response, call_llm

            fund = db.query(Fund).filter(Fund.code == strategy.fund_code).first()
            estimate = get_fund_estimate(strategy.fund_code)

            fund_info = {
                "code": strategy.fund_code,
                "name": estimate.get("name", fund.name if fund else ""),
                "type": fund.type if fund else "",
                "current_nav": estimate.get("current_nav") if estimate else (float(fund.current_nav) if fund else None),
                "nav_date": estimate.get("nav_date", ""),
                "estimate_nav": estimate.get("estimate_nav") if estimate else None,
                "estimate_change_pct": estimate.get("estimate_change_pct") if estimate else None,
            }

            history_items = (
                db.query(NavHistory)
                .filter(NavHistory.fund_code == strategy.fund_code)
                .order_by(NavHistory.date.asc())
                .limit(90)
                .all()
            )
            history = [
                {"date": item.date.isoformat(), "nav": float(item.nav), "change_pct": None}
                for item in history_items
            ]

            holding = db.query(Holding).filter(Holding.fund_code == strategy.fund_code).first()
            holding_info = None
            if holding:
                from app.services.portfolio import calculate_holding_pnl
                h_resp = calculate_holding_pnl(db, holding, fund=fund, estimate=estimate)
                holding_info = {
                    "purchase_date": h_resp.purchase_date,
                    "purchase_nav": h_resp.purchase_nav,
                    "shares": h_resp.shares,
                    "amount": h_resp.amount,
                    "current_value": h_resp.current_value,
                    "pnl": h_resp.pnl,
                    "pnl_pct": h_resp.pnl_pct,
                }

            user_prompt = _build_fund_prompt(fund_info, history, None, holding_info)
            raw = asyncio.new_event_loop().run_until_complete(
                call_llm(SYSTEM_PROMPT_FUND, user_prompt, temperature=0.6, max_tokens=1024)
            )
            cached = _parse_fund_response(raw)
            cached["cached_at"] = datetime.now().isoformat()
            prediction_cache.set(cache_key, cached)
        except Exception as e:
            logger.error(f"AI analysis failed for {strategy.fund_code}: {e}")
            return None

    recommendation = cached.get("recommendation")
    confidence = cached.get("confidence", "low")
    conf_level = confidence_order.get(confidence, 0)
    key_points = cached.get("key_points", [])

    # Only act on buy or sell with sufficient confidence
    if recommendation not in ("buy", "sell"):
        return None

    if conf_level < min_level:
        logger.info(f"AI signal confidence too low for {strategy.fund_code}: {confidence} < {min_confidence}")
        return None

    signal_type = "buy" if recommendation == "buy" else "sell"

    if _has_recent_signal(db, strategy.fund_code, strategy.id, signal_type, strategy.cooldown_days):
        return None

    price = _get_latest_nav(strategy.fund_code) or 0
    reason = "; ".join(key_points[:3]) if key_points else f"AI分析建议{signal_type}"

    return _create_signal(
        db, strategy, signal_type, price, reason, confidence=confidence,
    )


# ---------------------------------------------------------------------------
# Dispatch & batch
# ---------------------------------------------------------------------------

_EVALUATORS = {
    "ma_crossover": _evaluate_ma_crossover,
    "take_profit": _evaluate_take_profit,
    "stop_loss": _evaluate_stop_loss,
    "ai_signal": _evaluate_ai_signal,
}


def evaluate_strategy(strategy: TradingStrategy, db: Session) -> TradeSignal | None:
    """Evaluate a single strategy and return a new TradeSignal if conditions are met."""
    evaluator = _EVALUATORS.get(strategy.strategy_type)
    if not evaluator:
        logger.warning(f"Unknown strategy type: {strategy.strategy_type}")
        return None
    try:
        return evaluator(strategy, db)
    except Exception as e:
        logger.error(f"Error evaluating strategy {strategy.id} ({strategy.strategy_type}): {e}")
        return None


def evaluate_all_strategies(db: Session) -> list[TradeSignal]:
    """Evaluate all active strategies. Returns list of newly created signals."""
    strategies = (
        db.query(TradingStrategy)
        .filter(TradingStrategy.is_active == True)
        .all()
    )
    new_signals = []
    for strat in strategies:
        signal = evaluate_strategy(strat, db)
        if signal:
            new_signals.append(signal)
    if new_signals:
        db.commit()
    logger.info(f"Evaluated {len(strategies)} strategies → {len(new_signals)} new signals")
    return new_signals
