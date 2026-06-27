from sqlalchemy import Column, Integer, String, Numeric, Date, Text, ForeignKey
from app.database import Base


class Holding(Base):
    __tablename__ = "holdings"

    id = Column(Integer, primary_key=True, autoincrement=True)
    fund_code = Column(String(6), ForeignKey("funds.code"), nullable=False)
    purchase_date = Column(Date, nullable=False)
    purchase_nav = Column(Numeric(10, 4), nullable=False)
    amount = Column(Numeric(15, 2), nullable=False)
    shares = Column(Numeric(15, 4), nullable=False)
    notes = Column(Text, nullable=True)

    def __repr__(self):
        return f"<Holding id={self.id} fund={self.fund_code} amount={self.amount}>"
