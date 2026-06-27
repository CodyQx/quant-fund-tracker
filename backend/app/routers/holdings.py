from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from decimal import Decimal

from app.database import get_db
from app.models.holding import Holding
from app.models.fund import Fund
from app.schemas.holding import HoldingCreate, HoldingUpdate, HoldingResponse
from app.services.eastmoney import get_fund_estimate
from app.services.portfolio import calculate_holding_pnl

router = APIRouter(prefix="/api", tags=["holdings"])


@router.get("/holdings", response_model=list[HoldingResponse])
def list_holdings(db: Session = Depends(get_db)):
    holdings = db.query(Holding).order_by(Holding.purchase_date.desc()).all()

    # Refresh NAV for all held funds before calculating P&L
    fund_codes = {h.fund_code for h in holdings}
    estimates = {}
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
                    update_time=datetime.now(),
                )
                db.add(fund)
            else:
                fund.current_nav = estimate["current_nav"] or fund.current_nav
                fund.name = estimate["name"] or fund.name
                fund.update_time = datetime.now()

    if fund_codes:
        db.commit()

    return [calculate_holding_pnl(db, h, estimate=estimates.get(h.fund_code)) for h in holdings]


@router.post("/holdings", response_model=HoldingResponse, status_code=201)
def create_holding(data: HoldingCreate, db: Session = Depends(get_db)):
    # Ensure fund exists in DB
    fund = db.query(Fund).filter(Fund.code == data.fund_code).first()
    if not fund:
        # Try to fetch fund info
        estimate = get_fund_estimate(data.fund_code)
        if estimate:
            fund = Fund(
                code=estimate["code"],
                name=estimate["name"],
                current_nav=estimate["current_nav"],
            )
            db.add(fund)
            db.flush()
        else:
            raise HTTPException(
                status_code=404,
                detail=f"未找到基金代码 {data.fund_code}，请确认代码正确",
            )

    shares = round(data.amount / data.purchase_nav, 4)
    holding = Holding(
        fund_code=data.fund_code,
        purchase_date=data.purchase_date,
        purchase_nav=data.purchase_nav,
        amount=data.amount,
        shares=shares,
        notes=data.notes,
    )
    db.add(holding)
    db.commit()
    db.refresh(holding)

    # Re-fetch estimate for P&L calculation
    estimate = get_fund_estimate(data.fund_code)
    return calculate_holding_pnl(db, holding, estimate=estimate)


@router.put("/holdings/{holding_id}", response_model=HoldingResponse)
def update_holding(holding_id: int, data: HoldingUpdate, db: Session = Depends(get_db)):
    holding = db.query(Holding).filter(Holding.id == holding_id).first()
    if not holding:
        raise HTTPException(status_code=404, detail="持仓记录不存在")

    update_data = data.model_dump(exclude_unset=True)
    if "purchase_nav" in update_data or "amount" in update_data:
        nav = update_data.get("purchase_nav", float(holding.purchase_nav))
        amt = update_data.get("amount", float(holding.amount))
        update_data["shares"] = round(amt / nav, 4)

    for key, val in update_data.items():
        setattr(holding, key, val)

    db.commit()
    db.refresh(holding)
    estimate = get_fund_estimate(holding.fund_code)
    return calculate_holding_pnl(db, holding, estimate=estimate)


@router.delete("/holdings/{holding_id}", status_code=204)
def delete_holding(holding_id: int, db: Session = Depends(get_db)):
    holding = db.query(Holding).filter(Holding.id == holding_id).first()
    if not holding:
        raise HTTPException(status_code=404, detail="持仓记录不存在")
    db.delete(holding)
    db.commit()
    return None
