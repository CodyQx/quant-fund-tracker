from sqlalchemy import Column, String, Numeric, DateTime
from app.database import Base


class Fund(Base):
    __tablename__ = "funds"

    code = Column(String(6), primary_key=True)
    name = Column(String(100), nullable=False)
    type = Column(String(50), nullable=True)
    current_nav = Column(Numeric(10, 4), nullable=True)
    accumulated_nav = Column(Numeric(10, 4), nullable=True)
    update_time = Column(DateTime, nullable=True)

    def __repr__(self):
        return f"<Fund code={self.code} name={self.name}>"
