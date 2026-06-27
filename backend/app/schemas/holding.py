from pydantic import BaseModel, Field
from typing import Optional
from datetime import date


class HoldingCreate(BaseModel):
    fund_code: str = Field(..., min_length=6, max_length=6)
    purchase_date: date
    purchase_nav: float = Field(..., gt=0)
    amount: float = Field(..., gt=0)
    notes: Optional[str] = None


class HoldingUpdate(BaseModel):
    purchase_date: Optional[date] = None
    purchase_nav: Optional[float] = Field(None, gt=0)
    amount: Optional[float] = Field(None, gt=0)
    notes: Optional[str] = None


class HoldingResponse(BaseModel):
    id: int
    fund_code: str
    fund_name: Optional[str] = None
    fund_type: Optional[str] = None
    purchase_date: str
    purchase_nav: float
    amount: float
    shares: float
    current_nav: Optional[float] = None
    confirmed_nav: Optional[float] = None       # dwjz (昨日确认净值), always the last confirmed NAV
    estimate_nav: Optional[float] = None         # gsz (实时估算值), real-time estimate
    estimate_change_pct: Optional[float] = None  # estimate change percentage
    is_trading: bool = False                     # whether currently in trading hours
    current_value: Optional[float] = None
    pnl: Optional[float] = None
    pnl_pct: Optional[float] = None
    notes: Optional[str] = None
