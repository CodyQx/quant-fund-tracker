from datetime import date as date_type, datetime, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc, func

from app.database import get_db
from app.models.portfolio_snapshot import PortfolioSnapshot
from app.models.fund import Fund
from app.services.portfolio import get_portfolio_summary
from app.schemas.portfolio import (
    PortfolioSummary,
    PortfolioSnapshotResponse,
    PortfolioSnapshotList,
    ValueTrendPoint,
    ValueTrendResponse,
    DataFreshnessResponse,
)

router = APIRouter(prefix="/api", tags=["portfolio"])


@router.get("/portfolio", response_model=PortfolioSummary)
def portfolio_summary(db: Session = Depends(get_db)):
    """Get full portfolio summary with P&L for all holdings."""
    return get_portfolio_summary(db)


# ---------------------------------------------------------------------------
# Historical snapshots
# ---------------------------------------------------------------------------

@router.get("/portfolio/snapshots", response_model=PortfolioSnapshotList)
def list_snapshots(
    start_date: str = Query(None, description="开始日期 (YYYY-MM-DD)"),
    end_date: str = Query(None, description="结束日期 (YYYY-MM-DD)"),
    limit: int = Query(90, ge=1, le=365),
    db: Session = Depends(get_db),
):
    """Get historical portfolio snapshots within a date range."""
    query = db.query(PortfolioSnapshot).order_by(PortfolioSnapshot.date.desc())

    if start_date:
        query = query.filter(PortfolioSnapshot.date >= start_date)
    if end_date:
        query = query.filter(PortfolioSnapshot.date <= end_date)

    snapshots = query.limit(limit).all()
    # Return in ascending order for charts
    snapshots.reverse()

    return PortfolioSnapshotList(
        snapshots=[
            PortfolioSnapshotResponse(
                id=s.id,
                date=s.date.isoformat(),
                total_value=float(s.total_value),
                total_cost=float(s.total_cost),
                total_pnl=float(s.total_pnl),
                total_pnl_pct=float(s.total_pnl_pct),
                fund_count=s.fund_count,
                details=s.details,
                created_at=s.created_at.isoformat() if s.created_at else None,
            )
            for s in snapshots
        ],
        count=len(snapshots),
    )


@router.get("/portfolio/snapshots/latest", response_model=PortfolioSnapshotResponse)
def latest_snapshot(db: Session = Depends(get_db)):
    """Get the most recent portfolio snapshot."""
    snap = (
        db.query(PortfolioSnapshot)
        .order_by(PortfolioSnapshot.date.desc())
        .first()
    )
    if not snap:
        return PortfolioSnapshotResponse(
            id=0,
            date="",
            total_value=0,
            total_cost=0,
            total_pnl=0,
            total_pnl_pct=0,
            fund_count=0,
            details=None,
            created_at=None,
        )
    return PortfolioSnapshotResponse(
        id=snap.id,
        date=snap.date.isoformat(),
        total_value=float(snap.total_value),
        total_cost=float(snap.total_cost),
        total_pnl=float(snap.total_pnl),
        total_pnl_pct=float(snap.total_pnl_pct),
        fund_count=snap.fund_count,
        details=snap.details,
        created_at=snap.created_at.isoformat() if snap.created_at else None,
    )


@router.get("/portfolio/value-trend", response_model=ValueTrendResponse)
def value_trend(
    days: int = Query(90, ge=7, le=365, description="回溯天数"),
    db: Session = Depends(get_db),
):
    """Get portfolio value trend data for charting."""
    cutoff = date_type.today() - timedelta(days=days)
    snapshots = (
        db.query(PortfolioSnapshot)
        .filter(PortfolioSnapshot.date >= cutoff)
        .order_by(PortfolioSnapshot.date.asc())
        .all()
    )

    data = [
        ValueTrendPoint(
            date=s.date.isoformat(),
            total_value=float(s.total_value),
            total_cost=float(s.total_cost),
            total_pnl=float(s.total_pnl),
            total_pnl_pct=float(s.total_pnl_pct),
        )
        for s in snapshots
    ]

    return ValueTrendResponse(
        data=data,
        earliest_date=data[0].date if data else None,
        latest_date=data[-1].date if data else None,
    )


@router.get("/portfolio/data-freshness", response_model=DataFreshnessResponse)
def data_freshness(db: Session = Depends(get_db)):
    """Check how fresh the data is."""
    today = date_type.today()

    # Last NAV update from any fund
    last_fund = db.query(Fund).order_by(desc(Fund.update_time)).first()
    last_nav = last_fund.update_time.isoformat() if last_fund and last_fund.update_time else None

    # Last snapshot date
    last_snap = (
        db.query(PortfolioSnapshot)
        .order_by(desc(PortfolioSnapshot.date))
        .first()
    )
    last_snapshot_date = last_snap.date.isoformat() if last_snap else None

    # Check prediction cache freshness
    from app.services.scheduler import prediction_cache
    last_pred = None
    for key in ["pred_"]:  # check if any cached prediction exists
        cached = prediction_cache.get(f"pred_{last_fund.code}") if last_fund else None
        if cached and cached.get("cached_at"):
            last_pred = cached["cached_at"]
            break

    is_fresh = last_snapshot_date == today.isoformat()

    return DataFreshnessResponse(
        last_nav_update=last_nav,
        last_snapshot_date=last_snapshot_date,
        last_prediction_date=last_pred,
        is_fresh=is_fresh,
    )
