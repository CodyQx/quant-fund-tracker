from sqlalchemy import Column, Integer, String, Numeric, Date, DateTime, Text
from sqlalchemy.sql import func

from app.database import Base


class PortfolioSnapshot(Base):
    """Daily portfolio market-value snapshot for historical tracking."""

    __tablename__ = "portfolio_snapshots"

    id = Column(Integer, primary_key=True, autoincrement=True)
    date = Column(Date, nullable=False, unique=True, index=True)
    total_value = Column(Numeric(15, 2), nullable=False, comment="总市值")
    total_cost = Column(Numeric(15, 2), nullable=False, comment="总成本")
    total_pnl = Column(Numeric(15, 2), nullable=False, comment="总盈亏")
    total_pnl_pct = Column(Numeric(8, 2), nullable=False, comment="盈亏百分比")
    fund_count = Column(Integer, nullable=False, default=0, comment="持仓基金数")
    details = Column(Text, nullable=True, comment="JSON: 每只基金的明细")
    created_at = Column(DateTime, server_default=func.now())

    def __repr__(self):
        return (
            f"<PortfolioSnapshot date={self.date} "
            f"value={self.total_value} pnl={self.total_pnl}>"
        )
