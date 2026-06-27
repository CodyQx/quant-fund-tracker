from sqlalchemy import Column, Integer, String, Numeric, Date, UniqueConstraint
from app.database import Base


class NavHistory(Base):
    __tablename__ = "nav_history"

    id = Column(Integer, primary_key=True, autoincrement=True)
    fund_code = Column(String(6), nullable=False, index=True)
    date = Column(Date, nullable=False)
    nav = Column(Numeric(10, 4), nullable=False)
    accumulated_nav = Column(Numeric(10, 4), nullable=True)

    __table_args__ = (
        UniqueConstraint("fund_code", "date", name="uq_fund_date"),
    )

    def __repr__(self):
        return f"<NavHistory fund={self.fund_code} date={self.date} nav={self.nav}>"
