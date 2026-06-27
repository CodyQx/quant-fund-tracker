from pydantic import BaseModel
from typing import Optional, Literal


class SMAResponse(BaseModel):
    model: str = "sma"
    fund_code: str
    data: list[dict]


class EMAResponse(BaseModel):
    model: str = "ema"
    fund_code: str
    data: list[dict]


class RSIResponse(BaseModel):
    model: str = "rsi"
    fund_code: str
    period: int
    data: list[dict]


class RegressionResponse(BaseModel):
    model: str = "linear_regression"
    fund_code: str
    slope: float
    intercept: float
    r_squared: float
    historical: list[dict]
    projection: list[dict]


class ExpSmoothResponse(BaseModel):
    model: str = "exp_smooth"
    fund_code: str
    alpha: float
    beta: float
    trend_slope: float
    historical: list[dict]
    projection: list[dict]


class SimulationResponse(BaseModel):
    model: str = "monte_carlo"
    fund_code: str
    historical_return_mean: float
    historical_return_std: float
    projection: list[dict]
    var_95: float
    expected_terminal_nav: float
    prob_up: float


class PredictionError(BaseModel):
    detail: str
