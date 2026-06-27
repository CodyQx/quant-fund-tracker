"""
AI analysis endpoints.
"""
import logging
from datetime import date as date_type

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.fund import Fund
from app.models.holding import Holding
from app.models.nav_history import NavHistory
from app.schemas.ai import (
    AIAnalyzeRequest,
    AIAnalyzeResponse,
    AIPortfolioRequest,
    AIPortfolioResponse,
)
from app.services import ai_service
from app.services.eastmoney import get_fund_estimate
from app.services.portfolio import get_portfolio_summary

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.post("/analyze/{fund_code}", response_model=AIAnalyzeResponse)
async def analyze_fund(
    fund_code: str,
    request: AIAnalyzeRequest = None,
    db: Session = Depends(get_db),
):
    """AI analysis for a single fund. Uses historical NAV data and optional predictions."""
    if request is None:
        request = AIAnalyzeRequest(fund_code=fund_code, include_predictions=True)

    # Gather fund info
    fund = db.query(Fund).filter(Fund.code == fund_code).first()
    estimate = get_fund_estimate(fund_code)

    if not fund and not estimate:
        raise HTTPException(status_code=404, detail=f"未找到基金代码 {fund_code}")

    fund_info = {
        "code": fund_code,
        "name": estimate.get("name", fund.name if fund else "未知"),
        "type": fund.type if fund else (estimate.get("type", "")),
        "current_nav": estimate.get("current_nav") if estimate else (float(fund.current_nav) if fund else None),
        "nav_date": estimate.get("nav_date", ""),
        "estimate_nav": estimate.get("estimate_nav") if estimate else None,
        "estimate_change_pct": estimate.get("estimate_change_pct") if estimate else None,
    }

    # Gather historical NAV data
    history_items = (
        db.query(NavHistory)
        .filter(NavHistory.fund_code == fund_code)
        .order_by(NavHistory.date.asc())
        .limit(90)
        .all()
    )
    history = [
        {
            "date": item.date.isoformat(),
            "nav": float(item.nav),
            "accumulated_nav": float(item.accumulated_nav) if item.accumulated_nav else None,
            "change_pct": None,
        }
        for item in history_items
    ]

    # Gather prediction data if requested
    prediction = None
    if request.include_predictions:
        from app.services.scheduler import prediction_cache
        cached = prediction_cache.get(f"pred_{fund_code}")
        if cached and cached.get("models"):
            # Use the best model (prefer linear_regression)
            for model_key in ["linear_regression", "exp_smooth", "monte_carlo"]:
                if model_key in cached["models"]:
                    prediction = cached["models"][model_key]
                    prediction["model"] = model_key
                    break

    # Gather holding info
    holding = db.query(Holding).filter(Holding.fund_code == fund_code).first()
    holding_info = None
    if holding:
        from app.services.portfolio import calculate_holding_pnl
        h_resp = calculate_holding_pnl(db, holding, fund=fund, estimate=estimate)
        holding_info = {
            "purchase_date": h_resp.purchase_date,
            "purchase_nav": h_resp.purchase_nav,
            "shares": h_resp.shares,
            "amount": h_resp.amount,
            "current_value": h_resp.current_value,
            "pnl": h_resp.pnl,
            "pnl_pct": h_resp.pnl_pct,
        }

    # Build prompt and call LLM
    user_prompt = ai_service._build_fund_prompt(fund_info, history, prediction, holding_info)

    try:
        raw_response = await ai_service.call_llm(
            system_prompt=ai_service.SYSTEM_PROMPT_FUND,
            user_prompt=user_prompt,
            temperature=0.7,
            max_tokens=2048,
        )
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.error(f"LLM call failed: {e}")
        raise HTTPException(status_code=502, detail=f"AI服务调用失败: {str(e)}")

    parsed = ai_service._parse_fund_response(raw_response)

    return AIAnalyzeResponse(
        fund_code=fund_code,
        fund_name=fund_info["name"],
        analysis=parsed["analysis"],
        recommendation=parsed.get("recommendation"),
        confidence=parsed.get("confidence"),
        key_points=parsed.get("key_points", []),
    )


@router.post("/portfolio", response_model=AIPortfolioResponse)
async def analyze_portfolio(
    request: AIPortfolioRequest = None,
    db: Session = Depends(get_db),
):
    """AI analysis for the entire portfolio."""
    if request is None:
        request = AIPortfolioRequest(include_predictions=True)

    # Gather portfolio summary
    summary = get_portfolio_summary(db)
    portfolio_data = {
        "total_investment": summary.total_investment,
        "current_value": summary.current_value,
        "total_pnl": summary.total_pnl,
        "total_pnl_pct": summary.total_pnl_pct,
        "holdings": [
            {
                "fund_code": h.fund_code,
                "fund_name": h.fund_name,
                "fund_type": h.fund_type,
                "purchase_date": h.purchase_date,
                "purchase_nav": h.purchase_nav,
                "amount": h.amount,
                "shares": h.shares,
                "current_value": h.current_value,
                "pnl": h.pnl,
                "pnl_pct": h.pnl_pct,
                "is_trading": h.is_trading,
                "estimate_change_pct": h.estimate_change_pct,
            }
            for h in summary.holdings
        ],
    }

    # Build prompt and call LLM
    user_prompt = ai_service._build_portfolio_prompt(portfolio_data)

    try:
        raw_response = await ai_service.call_llm(
            system_prompt=ai_service.SYSTEM_PROMPT_PORTFOLIO,
            user_prompt=user_prompt,
            temperature=0.7,
            max_tokens=3072,
        )
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.error(f"LLM call failed: {e}")
        raise HTTPException(status_code=502, detail=f"AI服务调用失败: {str(e)}")

    parsed = ai_service._parse_portfolio_response(raw_response)

    return AIPortfolioResponse(
        analysis=parsed["analysis"],
        overall_assessment=parsed.get("overall_assessment"),
        risk_level=parsed.get("risk_level"),
        suggestions=parsed.get("suggestions", []),
        key_points=parsed.get("key_points", []),
    )
