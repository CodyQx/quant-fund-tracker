"""API endpoints for scheduler control and monitoring."""

import logging
from fastapi import APIRouter, HTTPException

from app.services.scheduler import (
    get_jobs_status,
    get_recent_logs,
    job_refresh_all_nav,
    job_sync_history,
    job_snapshot_portfolio,
    job_run_predictions,
    job_cleanup_old_cache,
    job_evaluate_strategies,
    job_send_signal_notifications,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/scheduler", tags=["scheduler"])

# Map task names to their callables
_TASK_MAP = {
    "refresh_all_nav": job_refresh_all_nav,
    "sync_history": job_sync_history,
    "snapshot_portfolio": job_snapshot_portfolio,
    "run_predictions": job_run_predictions,
    "cleanup_old_cache": job_cleanup_old_cache,
    "evaluate_strategies": job_evaluate_strategies,
    "send_signal_notifications": job_send_signal_notifications,
}


@router.get("/status")
def scheduler_status():
    """Return status of all registered scheduler jobs."""
    jobs = get_jobs_status()
    return {"jobs": jobs, "count": len(jobs)}


@router.post("/trigger/{task_name}")
def trigger_task(task_name: str):
    """Manually trigger a scheduled task immediately."""
    if task_name not in _TASK_MAP:
        raise HTTPException(
            status_code=404,
            detail=f"未知任务: {task_name}。可用任务: {list(_TASK_MAP.keys())}",
        )
    logger.info("Manual trigger: %s", task_name)
    result = _TASK_MAP[task_name]()
    return {"task": task_name, "result": result}


@router.get("/logs")
def scheduler_logs(limit: int = 50):
    """Return recent job execution logs."""
    return {"logs": get_recent_logs(limit)}
