"""Trading schemas — strategies, signals, trades."""
from typing import Optional, Literal
from pydantic import BaseModel, Field
from datetime import datetime


# ---------------------------------------------------------------------------
# Strategy
# ---------------------------------------------------------------------------

class StrategyCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    fund_code: str = Field(..., min_length=6, max_length=6)
    strategy_type: Literal["ma_crossover", "take_profit", "stop_loss", "ai_signal"]
    parameters: dict = Field(..., description="JSON object with strategy-specific parameters")
    is_active: bool = True
    cooldown_days: int = Field(default=3, ge=0, le=30)


class StrategyUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    parameters: Optional[dict] = None
    is_active: Optional[bool] = None
    cooldown_days: Optional[int] = Field(None, ge=0, le=30)


class StrategyResponse(BaseModel):
    id: int
    name: str
    fund_code: str
    fund_name: Optional[str] = None
    strategy_type: str
    parameters: dict
    is_active: bool
    cooldown_days: int
    created_at: Optional[str] = None
    updated_at: Optional[str] = None
    signal_count: int = 0
    last_signal_at: Optional[str] = None

    class Config:
        from_attributes = True


class StrategyListResponse(BaseModel):
    strategies: list[StrategyResponse]
    count: int


# ---------------------------------------------------------------------------
# Signal
# ---------------------------------------------------------------------------

class SignalResponse(BaseModel):
    id: int
    fund_code: str
    fund_name: Optional[str] = None
    strategy_id: int
    strategy_name: Optional[str] = None
    strategy_type: Optional[str] = None
    signal_type: str
    signal_price: float
    reason: Optional[str] = None
    confidence: Optional[str] = None
    status: str
    created_at: Optional[str] = None
    executed_at: Optional[str] = None
    notes: Optional[str] = None

    class Config:
        from_attributes = True


class SignalListResponse(BaseModel):
    signals: list[SignalResponse]
    count: int


class ExecuteSignalRequest(BaseModel):
    is_simulated: bool = True
    notes: Optional[str] = None


class SignalStatsResponse(BaseModel):
    total_signals: int
    pending: int
    executed: int
    ignored: int
    expired: int
    by_type: dict = Field(default_factory=dict)


# ---------------------------------------------------------------------------
# Trade
# ---------------------------------------------------------------------------

class TradeResponse(BaseModel):
    id: int
    fund_code: str
    fund_name: Optional[str] = None
    signal_id: Optional[int] = None
    trade_type: str
    price: float
    shares: float
    amount: float
    pnl: Optional[float] = None
    pnl_pct: Optional[float] = None
    is_simulated: bool
    notes: Optional[str] = None
    executed_at: Optional[str] = None

    class Config:
        from_attributes = True


class TradeListResponse(BaseModel):
    trades: list[TradeResponse]
    count: int


class TradeStatsResponse(BaseModel):
    total_trades: int
    total_buys: int
    total_sells: int
    simulated_trades: int
    real_trades: int
    total_pnl: float = 0.0
    win_count: int = 0
    loss_count: int = 0
    win_rate: float = 0.0
