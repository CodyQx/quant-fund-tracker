from datetime import date as date_type, datetime
from typing import Optional
from pydantic import BaseModel
from app.schemas.holding import HoldingResponse


class PortfolioSummary(BaseModel):
    total_investment: float
    current_value: float
    total_pnl: float
    total_pnl_pct: float
    as_of_date: str
    holdings: list[HoldingResponse]


class PortfolioSnapshotResponse(BaseModel):
    id: int
    date: str
    total_value: float
    total_cost: float
    total_pnl: float
    total_pnl_pct: float
    fund_count: int
    details: Optional[str] = None
    created_at: Optional[str] = None

    class Config:
        from_attributes = True


class PortfolioSnapshotList(BaseModel):
    snapshots: list[PortfolioSnapshotResponse]
    count: int


class ValueTrendPoint(BaseModel):
    date: str
    total_value: float
    total_cost: float
    total_pnl: float
    total_pnl_pct: float


class ValueTrendResponse(BaseModel):
    data: list[ValueTrendPoint]
    earliest_date: Optional[str] = None
    latest_date: Optional[str] = None


class DataFreshnessResponse(BaseModel):
    last_nav_update: Optional[str] = None
    last_snapshot_date: Optional[str] = None
    last_prediction_date: Optional[str] = None
    is_fresh: bool  # True if updated today
