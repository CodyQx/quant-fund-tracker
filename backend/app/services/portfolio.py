from decimal import Decimal
from datetime import date
from sqlalchemy.orm import Session

from app.models.holding import Holding
from app.models.fund import Fund
from app.services.eastmoney import get_fund_estimate
from app.schemas.holding import HoldingResponse
from app.schemas.portfolio import PortfolioSummary


def calculate_holding_pnl(
    db: Session,
    holding: Holding,
    fund: Fund | None = None,
    estimate: dict | None = None,
) -> HoldingResponse:
    """Calculate P&L for a single holding.

    Uses the best available NAV:
    - During trading hours: gsz (real-time estimate)
    - Outside trading hours: dwjz (confirmed NAV)
    """
    if fund is None:
        fund = db.query(Fund).filter(Fund.code == holding.fund_code).first()

    confirmed_nav = float(fund.current_nav) if fund and fund.current_nav else None
    purchase_nav = float(holding.purchase_nav)
    amount = float(holding.amount)
    shares = float(holding.shares)

    # Determine best NAV and estimate data
    estimate_nav = None
    estimate_change_pct = None
    is_trading = False
    best_nav = confirmed_nav  # default to confirmed

    if estimate:
        estimate_nav = estimate.get("estimate_nav") or None
        estimate_change_pct = estimate.get("estimate_change_pct") or None
        is_trading = estimate.get("is_trading", False)
        best_nav = estimate.get("best_nav", confirmed_nav)

    # Use best_nav as the display NAV for value calculation
    current_nav = best_nav if best_nav and best_nav > 0 else confirmed_nav

    current_value = round(shares * current_nav, 2) if current_nav else None
    pnl = round(current_value - amount, 2) if current_value is not None else None
    pnl_pct = (
        round((current_nav - purchase_nav) / purchase_nav * 100, 2)
        if current_nav and purchase_nav > 0
        else None
    )

    return HoldingResponse(
        id=holding.id,
        fund_code=holding.fund_code,
        fund_name=fund.name if fund else None,
        fund_type=fund.type if fund else None,
        purchase_date=holding.purchase_date.isoformat(),
        purchase_nav=purchase_nav,
        amount=amount,
        shares=shares,
        current_nav=current_nav,
        confirmed_nav=confirmed_nav,
        estimate_nav=estimate_nav,
        estimate_change_pct=estimate_change_pct,
        is_trading=is_trading,
        current_value=current_value,
        pnl=pnl,
        pnl_pct=pnl_pct,
        notes=holding.notes,
    )


def get_portfolio_summary(db: Session) -> PortfolioSummary:
    """Get full portfolio summary with all holdings and their P&L."""
    holdings = db.query(Holding).order_by(Holding.purchase_date.desc()).all()

    # Refresh NAV data for all held funds — always fetch latest from API
    fund_codes = {h.fund_code for h in holdings}
    estimates = {}  # store estimate data per fund code for P&L calculation
    for code in fund_codes:
        fund = db.query(Fund).filter(Fund.code == code).first()
        estimate = get_fund_estimate(code)
        if estimate:
            estimates[code] = estimate
            if not fund:
                fund = Fund(
                    code=code,
                    name=estimate["name"],
                    current_nav=estimate["current_nav"],  # persist confirmed NAV (dwjz)
                    update_time=date.today(),
                )
                db.add(fund)
            else:
                # Always refresh with latest confirmed NAV from API (dwjz)
                fund.current_nav = estimate["current_nav"] or fund.current_nav
                fund.name = estimate["name"] or fund.name
                fund.update_time = date.today()

    if fund_codes:
        db.commit()

    holding_responses = []
    total_investment = 0.0
    total_current_value = 0.0

    for h in holdings:
        resp = calculate_holding_pnl(db, h, estimate=estimates.get(h.fund_code))
        holding_responses.append(resp)
        total_investment += resp.amount
        if resp.current_value is not None:
            total_current_value += resp.current_value

    total_pnl = round(total_current_value - total_investment, 2)
    total_pnl_pct = (
        round(total_pnl / total_investment * 100, 2)
        if total_investment > 0
        else 0.0
    )

    return PortfolioSummary(
        total_investment=round(total_investment, 2),
        current_value=round(total_current_value, 2),
        total_pnl=total_pnl,
        total_pnl_pct=total_pnl_pct,
        as_of_date=date.today().isoformat(),
        holdings=holding_responses,
    )
