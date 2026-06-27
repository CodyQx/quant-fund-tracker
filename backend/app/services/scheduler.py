"""
APScheduler-based task scheduler for automatic data refresh and predictions.

Jobs:
  - refresh_all_nav    : every trading day at 15:30 — update fund NAVs
  - sync_history       : every day at 2:00 AM — pull recent NAV history
  - snapshot_portfolio : every trading day at 15:45 — store daily market-cap snapshot
  - run_predictions    : every trading day at 16:00 — auto-predict for all holdings
  - cleanup_old_cache  : every Sunday at 3:00 AM — purge stale prediction caches
"""

import logging
import time
import json
from datetime import date, datetime, timedelta
from collections import deque
from decimal import Decimal

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.events import EVENT_JOB_EXECUTED, EVENT_JOB_ERROR

from app.database import SessionLocal, engine
from app.models.fund import Fund
from app.models.holding import Holding
from app.models.nav_history import NavHistory
from app.models.portfolio_snapshot import PortfolioSnapshot
from app.services.eastmoney import get_fund_estimate, get_fund_history
from app.services.portfolio import get_portfolio_summary
from app.services.prediction import (
    linear_regression_predict,
    exponential_smoothing_predict,
    monte_carlo_simulation,
)
from app.utils.cache import TTLCache

logger = logging.getLogger("scheduler")

# Prediction cache: 24h TTL
prediction_cache = TTLCache(default_ttl=86400)

# Execution log ring buffer (max 200 entries)
_log_buffer: deque[dict] = deque(maxlen=200)

scheduler = BackgroundScheduler(
    timezone="Asia/Shanghai",
    job_defaults={"coalesce": True, "max_instances": 1},
)

# ---------------------------------------------------------------------------
# Helper: check if a date is a trading day (Mon–Fri, skip major CN holidays)
# ---------------------------------------------------------------------------
_CN_HOLIDAYS_2026 = {
    # Chinese New Year 2026: Feb 16–22 (approx)
    # We approximate; a more accurate source would use an API
}

_CN_HOLIDAYS_2025 = set()


def is_trading_day(d: date) -> bool:
    """Return True if d falls on a weekday that is not a Chinese holiday."""
    if d.weekday() >= 5:  # Sat=5, Sun=6
        return False
    # Basic holiday check — extend via external calendar API if needed
    return d not in _CN_HOLIDAYS_2026 and d not in _CN_HOLIDAYS_2025


def _log_result(job_name: str, status: str, detail: str = ""):
    """Append a job execution record to the ring buffer."""
    _log_buffer.append({
        "job": job_name,
        "status": status,
        "detail": detail,
        "time": datetime.now().isoformat(),
    })


# ---------------------------------------------------------------------------
# Job implementations
# ---------------------------------------------------------------------------

def job_refresh_all_nav():
    """Fetch latest estimate NAV for every fund currently held."""
    job_name = "refresh_all_nav"
    logger.info("[%s] Starting…", job_name)
    if not is_trading_day(date.today()):
        _log_result(job_name, "skipped", "非交易日")
        return {"status": "skipped", "reason": "非交易日"}

    db = SessionLocal()
    try:
        codes = [r[0] for r in db.query(Holding.fund_code).distinct().all()]
        updated = 0
        for code in codes:
            try:
                est = get_fund_estimate(code)
                if not est:
                    continue
                fund = db.query(Fund).filter(Fund.code == code).first()
                if fund:
                    fund.current_nav = est.get("current_nav") or fund.current_nav
                    fund.name = est.get("name") or fund.name
                    fund.update_time = datetime.now()
                else:
                    db.add(Fund(
                        code=code,
                        name=est.get("name", ""),
                        current_nav=est.get("current_nav"),
                        update_time=datetime.now(),
                    ))
                updated += 1
                time.sleep(0.3)  # rate limit
            except Exception as exc:
                logger.warning("[%s] Fund %s failed: %s", job_name, code, exc)
        db.commit()
        _log_result(job_name, "ok", f"更新了 {updated}/{len(codes)} 只基金")
        logger.info("[%s] Done — %d/%d funds updated", job_name, updated, len(codes))
        return {"status": "ok", "updated": updated, "total": len(codes)}
    except Exception as exc:
        db.rollback()
        _log_result(job_name, "error", str(exc))
        logger.exception("[%s] Failed", job_name)
        return {"status": "error", "detail": str(exc)}
    finally:
        db.close()


def job_sync_history():
    """Pull latest 30 days of NAV history for all tracked funds."""
    job_name = "sync_history"
    logger.info("[%s] Starting…", job_name)
    db = SessionLocal()
    try:
        codes = [r[0] for r in db.query(Holding.fund_code).distinct().all()]
        total_inserted = 0
        for code in codes:
            try:
                result = get_fund_history(code, page=1, page_size=30)
                for item in result.get("data", []):
                    existing = db.query(NavHistory).filter(
                        NavHistory.fund_code == code,
                        NavHistory.date == item["date"],
                    ).first()
                    if not existing:
                        try:
                            item_date = date.fromisoformat(item["date"])
                        except (ValueError, TypeError):
                            continue
                        db.add(NavHistory(
                            fund_code=code,
                            date=item_date,
                            nav=item["nav"],
                            accumulated_nav=item.get("accumulated_nav"),
                        ))
                        total_inserted += 1
                db.commit()
                time.sleep(0.3)
            except Exception as exc:
                db.rollback()
                logger.warning("[%s] Fund %s failed: %s", job_name, code, exc)
        _log_result(job_name, "ok", f"新增 {total_inserted} 条历史记录")
        logger.info("[%s] Done — %d records inserted", job_name, total_inserted)
        return {"status": "ok", "inserted": total_inserted}
    except Exception as exc:
        db.rollback()
        _log_result(job_name, "error", str(exc))
        logger.exception("[%s] Failed", job_name)
        return {"status": "error", "detail": str(exc)}
    finally:
        db.close()


def job_snapshot_portfolio():
    """Take a daily snapshot of portfolio market value."""
    job_name = "snapshot_portfolio"
    logger.info("[%s] Starting…", job_name)
    if not is_trading_day(date.today()):
        _log_result(job_name, "skipped", "非交易日")
        return {"status": "skipped", "reason": "非交易日"}

    db = SessionLocal()
    try:
        today = date.today()

        # Check if snapshot already exists for today
        existing = db.query(PortfolioSnapshot).filter(
            PortfolioSnapshot.date == today
        ).first()
        if existing:
            _log_result(job_name, "skipped", "今日快照已存在")
            return {"status": "skipped", "reason": "今日快照已存在"}

        summary = get_portfolio_summary(db)

        # Build per-fund detail
        details = {}
        for h in summary.holdings:
            details[h.fund_code] = {
                "name": h.fund_name,
                "nav": h.current_nav,
                "shares": h.shares,
                "value": h.current_value,
                "pnl": h.pnl,
                "pnl_pct": h.pnl_pct,
            }

        snap = PortfolioSnapshot(
            date=today,
            total_value=summary.current_value,
            total_cost=summary.total_investment,
            total_pnl=summary.total_pnl,
            total_pnl_pct=summary.total_pnl_pct,
            fund_count=len(summary.holdings),
            details=json.dumps(details, ensure_ascii=False),
        )
        db.add(snap)
        db.commit()
        _log_result(job_name, "ok", f"市值: ¥{summary.current_value:,.2f}")
        logger.info("[%s] Done — value=%.2f", job_name, summary.current_value)
        return {"status": "ok", "value": summary.current_value}
    except Exception as exc:
        db.rollback()
        _log_result(job_name, "error", str(exc))
        logger.exception("[%s] Failed", job_name)
        return {"status": "error", "detail": str(exc)}
    finally:
        db.close()


def job_run_predictions():
    """Auto-run predictions for all tracked funds and cache results."""
    job_name = "run_predictions"
    logger.info("[%s] Starting…", job_name)
    if not is_trading_day(date.today()):
        _log_result(job_name, "skipped", "非交易日")
        return {"status": "skipped", "reason": "非交易日"}

    db = SessionLocal()
    try:
        codes = [r[0] for r in db.query(Holding.fund_code).distinct().all()]
        predicted = 0
        for code in codes:
            try:
                # Collect NAV history from DB
                records = (
                    db.query(NavHistory)
                    .filter(NavHistory.fund_code == code)
                    .order_by(NavHistory.date.asc())
                    .all()
                )
                if len(records) < 10:
                    logger.info("[%s] Fund %s: insufficient data (%d records)", job_name, code, len(records))
                    continue

                nav_list = [float(r.nav) for r in records]
                dates = [r.date.isoformat() for r in records]

                # Run all three prediction models
                cache_entry = {}

                lr = linear_regression_predict(nav_list, dates, lookback_days=90, project_days=30)
                if "error" not in lr:
                    cache_entry["linear_regression"] = lr

                es = exponential_smoothing_predict(nav_list, dates, lookback_days=90, project_days=30)
                if "error" not in es:
                    cache_entry["exp_smooth"] = es

                mc = monte_carlo_simulation(nav_list, project_days=30, simulations=1000, lookback_days=90)
                if "error" not in mc:
                    cache_entry["monte_carlo"] = mc

                if cache_entry:
                    cache_entry["cached_at"] = datetime.now().isoformat()
                    cache_entry["data_through"] = dates[-1]
                    prediction_cache.set(f"pred_{code}", cache_entry)
                    predicted += 1

                time.sleep(0.3)
            except Exception as exc:
                logger.warning("[%s] Fund %s prediction failed: %s", job_name, code, exc)

        _log_result(job_name, "ok", f"已预测 {predicted}/{len(codes)} 只基金")
        logger.info("[%s] Done — %d/%d funds predicted", job_name, predicted, len(codes))
        return {"status": "ok", "predicted": predicted, "total": len(codes)}
    except Exception as exc:
        db.rollback()
        _log_result(job_name, "error", str(exc))
        logger.exception("[%s] Failed", job_name)
        return {"status": "error", "detail": str(exc)}
    finally:
        db.close()


def job_cleanup_old_cache():
    """Purge prediction caches older than 7 days."""
    job_name = "cleanup_old_cache"
    logger.info("[%s] Starting…", job_name)
    try:
        # TTLCache auto-expires entries; global caches in eastmoney also have TTL.
        # Here we clear the prediction cache to keep it fresh.
        prediction_cache.clear()
        # Also clear the eastmoney caches to force fresh data next week
        from app.utils.cache import fund_cache, search_cache, estimate_cache
        fund_cache.clear()
        search_cache.clear()
        estimate_cache.clear()
        _log_result(job_name, "ok", "缓存已清理")
        logger.info("[%s] Done", job_name)
        return {"status": "ok"}
    except Exception as exc:
        _log_result(job_name, "error", str(exc))
        return {"status": "error", "detail": str(exc)}


def job_evaluate_strategies():
    """Evaluate all active trading strategies and generate signals."""
    job_name = "evaluate_strategies"
    logger.info("[%s] Starting…", job_name)
    try:
        if not is_trading_day(date.today()):
            _log_result(job_name, "skipped", "非交易日")
            return {"status": "skipped", "detail": "非交易日"}

        db = SessionLocal()
        try:
            from app.services.strategy_engine import evaluate_all_strategies
            new_signals = evaluate_all_strategies(db)
            _log_result(job_name, "ok", f"生成 {len(new_signals)} 个新信号")
            logger.info("[%s] Done — %d signals", job_name, len(new_signals))
            return {"status": "ok", "signals_generated": len(new_signals)}
        finally:
            db.close()
    except Exception as exc:
        logger.exception("[%s] Failed", job_name)
        _log_result(job_name, "error", str(exc))
        return {"status": "error", "detail": str(exc)}


def job_send_signal_notifications():
    """Send email notification for today's new trading signals."""
    job_name = "send_signal_notifications"
    logger.info("[%s] Starting…", job_name)
    try:
        if not is_trading_day(date.today()):
            _log_result(job_name, "skipped", "非交易日")
            return {"status": "skipped", "detail": "非交易日"}

        db = SessionLocal()
        try:
            from datetime import datetime as dt
            from app.models.trading import TradeSignal
            from app.models.fund import Fund
            from app.services.email_service import send_signal_email

            today_start = dt.now().replace(hour=0, minute=0, second=0, microsecond=0)
            signals = (
                db.query(TradeSignal)
                .filter(TradeSignal.created_at >= today_start, TradeSignal.status == "pending")
                .all()
            )

            if not signals:
                _log_result(job_name, "ok", "无新信号")
                return {"status": "ok", "detail": "无新信号"}

            signal_data = []
            for sig in signals:
                fund = db.query(Fund).filter(Fund.code == sig.fund_code).first()
                signal_data.append({
                    "fund_code": sig.fund_code,
                    "fund_name": fund.name if fund else sig.fund_code,
                    "signal_type": sig.signal_type,
                    "signal_price": f"{float(sig.signal_price):.4f}",
                    "reason": sig.reason or "策略自动生成",
                })

            success = send_signal_email(signal_data)
            status = "ok" if success else "error"
            _log_result(job_name, status, f"发送 {'成功' if success else '失败'}: {len(signals)} 条信号")
            return {"status": status, "signals_sent": len(signals) if success else 0}
        finally:
            db.close()
    except Exception as exc:
        logger.exception("[%s] Failed", job_name)
        _log_result(job_name, "error", str(exc))
        return {"status": "error", "detail": str(exc)}


# ---------------------------------------------------------------------------
# Scheduler lifecycle
# ---------------------------------------------------------------------------

def _job_listener(event):
    """Optional: log job execution events."""
    if event.exception:
        logger.error("Job %s raised: %s", event.job_id, event.exception)


def start_scheduler():
    """Register jobs and start the background scheduler."""
    # refresh_all_nav: 15:30 on Mon–Fri
    scheduler.add_job(
        job_refresh_all_nav,
        trigger=CronTrigger(day_of_week="mon-fri", hour=15, minute=30),
        id="refresh_all_nav",
        name="刷新基金净值",
        replace_existing=True,
    )

    # sync_history: 2:00 AM every day
    scheduler.add_job(
        job_sync_history,
        trigger=CronTrigger(hour=2, minute=0),
        id="sync_history",
        name="同步历史净值",
        replace_existing=True,
    )

    # snapshot_portfolio: 15:45 on Mon–Fri
    scheduler.add_job(
        job_snapshot_portfolio,
        trigger=CronTrigger(day_of_week="mon-fri", hour=15, minute=45),
        id="snapshot_portfolio",
        name="市值快照",
        replace_existing=True,
    )

    # run_predictions: 16:00 on Mon–Fri
    scheduler.add_job(
        job_run_predictions,
        trigger=CronTrigger(day_of_week="mon-fri", hour=16, minute=0),
        id="run_predictions",
        name="自动预测",
        replace_existing=True,
    )

    # cleanup_old_cache: 3:00 AM every Sunday
    scheduler.add_job(
        job_cleanup_old_cache,
        trigger=CronTrigger(day_of_week="sun", hour=3, minute=0),
        id="cleanup_old_cache",
        name="清理过期缓存",
        replace_existing=True,
    )

    # evaluate_strategies: 15:00 on Mon–Fri (market close)
    scheduler.add_job(
        job_evaluate_strategies,
        trigger=CronTrigger(day_of_week="mon-fri", hour=15, minute=0),
        id="evaluate_strategies",
        name="评估交易策略",
        replace_existing=True,
    )

    # send_signal_notifications: 15:05 on Mon–Fri (5 min after evaluation)
    scheduler.add_job(
        job_send_signal_notifications,
        trigger=CronTrigger(day_of_week="mon-fri", hour=15, minute=5),
        id="send_signal_notifications",
        name="发送交易信号邮件",
        replace_existing=True,
    )

    scheduler.add_listener(_job_listener, EVENT_JOB_EXECUTED | EVENT_JOB_ERROR)
    scheduler.start()
    logger.info("Scheduler started with %d jobs", len(scheduler.get_jobs()))


def shutdown_scheduler():
    """Gracefully shut down the scheduler."""
    if scheduler.running:
        scheduler.shutdown(wait=False)
        logger.info("Scheduler shut down")


def get_jobs_status() -> list[dict]:
    """Return status of all registered jobs for the API."""
    jobs = []
    for job in scheduler.get_jobs():
        jobs.append({
            "id": job.id,
            "name": job.name,
            "next_run_time": job.next_run_time.isoformat() if job.next_run_time else None,
            "trigger": str(job.trigger),
        })
    return jobs


def get_recent_logs(limit: int = 50) -> list[dict]:
    """Return recent job execution logs."""
    items = list(_log_buffer)
    return items[-limit:]
