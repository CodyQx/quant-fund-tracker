from datetime import date, date as date_type, datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.fund import Fund
from app.models.nav_history import NavHistory
from app.schemas.fund import (
    FundSearchResponse,
    FundDetail,
    FundHistoryResponse,
    FundHistoryItem,
)
import logging

from app.services.eastmoney import search_funds, get_fund_estimate, get_fund_history

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/funds", tags=["funds"])


@router.get("/search", response_model=FundSearchResponse)
def search_fund_endpoint(keyword: str = Query(..., min_length=2)):
    """Search funds by keyword."""
    logger.info(f"Searching funds with keyword: {keyword}")
    results = search_funds(keyword)
    logger.info(f"Search results for '{keyword}': {len(results)} funds found")
    return FundSearchResponse(results=results)


@router.get("/{code}", response_model=FundDetail)
def get_fund_detail(code: str, db: Session = Depends(get_db)):
    """Get fund detail with current NAV and real-time estimate."""
    fund = db.query(Fund).filter(Fund.code == code).first()

    # Get real-time estimate
    estimate = get_fund_estimate(code)

    is_trading = estimate.get("is_trading", False) if estimate else False

    if fund and estimate:
        # Persist confirmed NAV (dwjz) to DB
        fund.current_nav = estimate["current_nav"] or fund.current_nav
        fund.name = estimate["name"] or fund.name
        fund.update_time = datetime.now()
        db.commit()

    # For fund detail: show confirmed NAV as the main value, estimate separately
    confirmed_nav = estimate["current_nav"] if estimate else (
        float(fund.current_nav) if fund and fund.current_nav else None
    )

    return FundDetail(
        code=code,
        name=estimate["name"] if estimate else (fund.name if fund else ""),
        type=fund.type if fund else None,
        current_nav=confirmed_nav,
        accumulated_nav=None,
        nav_date=estimate["nav_date"] if estimate else None,
        estimate_nav=estimate["estimate_nav"] if estimate else None,
        estimate_change_pct=estimate["estimate_change_pct"] if estimate else None,
        estimate_time=estimate["estimate_time"] if estimate else None,
        is_trading=is_trading,
    )


@router.get("/{code}/history", response_model=FundHistoryResponse)
def get_fund_history_endpoint(
    code: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(100, ge=1, le=200),
    start_date: str = Query(None),
    end_date: str = Query(None),
    db: Session = Depends(get_db),
):
    """Get historical NAV data. Returns from DB if available, otherwise fetches from API."""
    # Check DB first
    query = db.query(NavHistory).filter(NavHistory.fund_code == code)
    if start_date:
        query = query.filter(NavHistory.date >= start_date)
    if end_date:
        query = query.filter(NavHistory.date <= end_date)

    total_count = query.count()
    db_items = query.order_by(NavHistory.date.asc()).offset(
        (page - 1) * page_size
    ).limit(page_size).all()

    if db_items and total_count > 0:
        items = [
            FundHistoryItem(
                date=item.date.isoformat(),
                nav=float(item.nav),
                accumulated_nav=float(item.accumulated_nav) if item.accumulated_nav else None,
                change_pct=None,
            )
            for item in db_items
        ]
        return FundHistoryResponse(
            data=items,
            total=total_count,
            page=page,
            page_size=page_size,
        )

    # Fetch from external API
    result = get_fund_history(code, page=page, page_size=page_size, start_date=start_date, end_date=end_date)

    # Store in DB
    for item in result["data"]:
        existing = db.query(NavHistory).filter(
            NavHistory.fund_code == code,
            NavHistory.date == item["date"],
        ).first()
        if not existing:
            try:
                item_date = date_type.fromisoformat(item["date"])
            except (ValueError, TypeError):
                continue
            db.add(NavHistory(
                fund_code=code,
                date=item_date,
                nav=item["nav"],
                accumulated_nav=item.get("accumulated_nav"),
            ))

    db.commit()

    items = [
        FundHistoryItem(
            date=item["date"],
            nav=item["nav"],
            accumulated_nav=item.get("accumulated_nav"),
            change_pct=item.get("change_pct"),
        )
        for item in result["data"]
    ]

    return FundHistoryResponse(
        data=items,
        total=result["total"],
        page=result["page"],
        page_size=result["page_size"],
    )
