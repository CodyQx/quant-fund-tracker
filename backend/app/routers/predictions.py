from datetime import date as date_type

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional

from app.database import get_db
from app.models.nav_history import NavHistory
from app.models.holding import Holding
from app.models.fund import Fund
from app.services.prediction import (
    compute_sma, compute_ema, compute_rsi,
    linear_regression_predict, exponential_smoothing_predict,
    monte_carlo_simulation, portfolio_prediction,
)
from app.services.eastmoney import get_fund_history, get_fund_estimate
from app.schemas.prediction import (
    SMAResponse, EMAResponse, RSIResponse,
    RegressionResponse, ExpSmoothResponse, SimulationResponse,
)

router = APIRouter(prefix="/api", tags=["predictions"])


def _get_nav_data(code: str, min_days: int, db: Session) -> tuple[list[float], list[str]]:
    """Get NAV data from DB or fetch from API. Returns (nav_list, dates_list)."""
    records = (
        db.query(NavHistory)
        .filter(NavHistory.fund_code == code)
        .order_by(NavHistory.date.asc())
        .all()
    )

    if not records or len(records) < min_days:
        # Fetch from API and store
        result = get_fund_history(code, page=1, page_size=min_days + 50)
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

        records = (
            db.query(NavHistory)
            .filter(NavHistory.fund_code == code)
            .order_by(NavHistory.date.asc())
            .all()
        )

    nav_list = [float(r.nav) for r in records]
    dates = [r.date.isoformat() for r in records]
    return nav_list, dates


@router.get("/funds/{code}/prediction")
def get_prediction(
    code: str,
    model: str = Query("regression", description="sma, ema, rsi, regression, exp_smooth, simulation"),
    periods: Optional[str] = Query("5,10,20,60", description="MA/EMA periods, comma-separated"),
    rsi_period: int = Query(14, ge=5, le=30, description="RSI period"),
    lookback_days: int = Query(90, ge=30, le=365),
    project_days: int = Query(30, ge=5, le=60),
    db: Session = Depends(get_db),
):
    """Get prediction data for a fund. Supports 6 model types."""
    if model == "sma":
        nav_list, dates = _get_nav_data(code, min(lookback_days, 5), db)
        if len(nav_list) < 5:
            raise HTTPException(status_code=400, detail="数据不足，至少需要5个交易日数据")

        period_list = [int(p.strip()) for p in periods.split(",") if p.strip()]
        sma_data = compute_sma(nav_list, period_list)

        # Attach dates
        result_data = []
        for i, entry in enumerate(sma_data):
            if i < len(dates):
                entry["date"] = dates[i]
            result_data.append(entry)

        return {"model": "sma", "fund_code": code, "data": result_data}

    elif model == "ema":
        nav_list, dates = _get_nav_data(code, min(lookback_days, 5), db)
        if len(nav_list) < 5:
            raise HTTPException(status_code=400, detail="数据不足，至少需要5个交易日数据")

        period_list = [int(p.strip()) for p in periods.split(",") if p.strip()]
        ema_data = compute_ema(nav_list, period_list)

        result_data = []
        for i, entry in enumerate(ema_data):
            if i < len(dates):
                entry["date"] = dates[i]
            result_data.append(entry)

        return {"model": "ema", "fund_code": code, "data": result_data}

    elif model == "rsi":
        nav_list, dates = _get_nav_data(code, max(lookback_days, rsi_period + 10), db)
        if len(nav_list) < rsi_period + 1:
            raise HTTPException(status_code=400, detail=f"数据不足，至少需要{rsi_period + 1}个交易日数据")

        rsi_data = compute_rsi(nav_list, rsi_period)

        result_data = []
        for i, entry in enumerate(rsi_data):
            if i < len(dates):
                entry["date"] = dates[i]
            result_data.append(entry)

        # Current signal
        current_signal = result_data[-1].get("signal") if result_data else None
        return {
            "model": "rsi",
            "fund_code": code,
            "period": rsi_period,
            "data": result_data,
            "current_signal": current_signal,
        }

    elif model == "regression":
        nav_list, dates = _get_nav_data(code, max(lookback_days, 10), db)
        if len(nav_list) < 10:
            raise HTTPException(status_code=400, detail="数据不足，至少需要10个交易日数据")

        result = linear_regression_predict(nav_list, dates, lookback_days, project_days)
        if "error" in result:
            raise HTTPException(status_code=400, detail=result["error"])

        result["model"] = "linear_regression"
        result["fund_code"] = code
        return result

    elif model == "exp_smooth":
        nav_list, dates = _get_nav_data(code, max(lookback_days, 10), db)
        if len(nav_list) < 10:
            raise HTTPException(status_code=400, detail="数据不足，至少需要10个交易日数据")

        result = exponential_smoothing_predict(nav_list, dates, lookback_days, project_days)
        if "error" in result:
            raise HTTPException(status_code=400, detail=result["error"])

        result["model"] = "exp_smooth"
        result["fund_code"] = code
        return result

    elif model == "simulation":
        nav_list, dates = _get_nav_data(code, max(lookback_days, 30), db)
        if len(nav_list) < 30:
            raise HTTPException(status_code=400, detail="数据不足，至少需要30个交易日数据")

        result = monte_carlo_simulation(nav_list, project_days, 1000, lookback_days)
        if "error" in result:
            raise HTTPException(status_code=400, detail=result["error"])

        result["model"] = "monte_carlo"
        result["fund_code"] = code
        return result

    else:
        raise HTTPException(status_code=400, detail=f"未知模型类型: {model}")


@router.get("/predictions/cached/{code}")
def get_cached_prediction(code: str):
    """Get auto-prediction results from cache (generated by scheduler)."""
    from app.services.scheduler import prediction_cache

    cached = prediction_cache.get(f"pred_{code}")
    if not cached:
        return {
            "fund_code": code,
            "cached": False,
            "message": "暂无缓存预测数据，请手动触发预测或等待定时任务执行",
        }

    return {
        "fund_code": code,
        "cached": True,
        "cached_at": cached.get("cached_at"),
        "data_through": cached.get("data_through"),
        "models": {
            "linear_regression": cached.get("linear_regression"),
            "exp_smooth": cached.get("exp_smooth"),
            "monte_carlo": cached.get("monte_carlo"),
        },
    }


@router.get("/predictions/portfolio/cached")
def get_cached_portfolio_prediction(db: Session = Depends(get_db)):
    """Get cached predictions for all held funds."""
    from app.services.scheduler import prediction_cache
    from app.models.holding import Holding

    holdings = db.query(Holding).order_by(Holding.purchase_date.desc()).all()
    results = []
    for h in holdings:
        fund = db.query(Fund).filter(Fund.code == h.fund_code).first()
        cached = prediction_cache.get(f"pred_{h.fund_code}")
        results.append({
            "fund_code": h.fund_code,
            "fund_name": fund.name if fund else h.fund_code,
            "shares": float(h.shares),
            "current_value": float(h.shares) * float(fund.current_nav) if fund and fund.current_nav else None,
            "cached": cached is not None,
            "cached_at": cached.get("cached_at") if cached else None,
            "models": {
                "linear_regression": cached.get("linear_regression"),
                "exp_smooth": cached.get("exp_smooth"),
                "monte_carlo": cached.get("monte_carlo"),
            } if cached else None,
        })

    return {"funds": results, "count": len(results)}


@router.get("/portfolio/prediction")
def get_portfolio_prediction(
    project_days: int = Query(30, ge=5, le=60),
    lookback_days: int = Query(90, ge=30, le=365),
    db: Session = Depends(get_db),
):
    """Get portfolio-level prediction aggregated across all holdings."""
    holdings = db.query(Holding).order_by(Holding.purchase_date.desc()).all()

    if not holdings:
        return {"error": "无持仓数据，请先添加基金持仓"}

    fund_nav_lists = []
    for h in holdings:
        fund = db.query(Fund).filter(Fund.code == h.fund_code).first()
        fund_name = fund.name if fund else h.fund_code

        # Get NAV data for this fund
        nav_list, dates = _get_nav_data(h.fund_code, min(lookback_days, 10), db)

        if len(nav_list) >= 10:
            fund_nav_lists.append({
                "code": h.fund_code,
                "name": fund_name,
                "shares": float(h.shares),
                "nav_list": nav_list,
                "dates": dates,
            })

    result = portfolio_prediction(fund_nav_lists, project_days, lookback_days)
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])

    return result
