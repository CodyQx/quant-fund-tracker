from pydantic import BaseModel, Field
from typing import Optional
from datetime import date, datetime


class FundSearchResult(BaseModel):
    code: str
    name: str
    type: Optional[str] = None


class FundSearchResponse(BaseModel):
    results: list[FundSearchResult]


class FundDetail(BaseModel):
    code: str
    name: str
    type: Optional[str] = None
    current_nav: Optional[float] = None
    accumulated_nav: Optional[float] = None
    nav_date: Optional[str] = None
    estimate_nav: Optional[float] = None
    estimate_change_pct: Optional[float] = None
    estimate_time: Optional[str] = None
    is_trading: bool = False


class FundHistoryItem(BaseModel):
    date: str
    nav: float
    accumulated_nav: Optional[float] = None
    change_pct: Optional[float] = None


class FundHistoryResponse(BaseModel):
    data: list[FundHistoryItem]
    total: int
    page: int
    page_size: int
