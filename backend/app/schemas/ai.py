from pydantic import BaseModel, Field
from typing import Optional


class AIAnalyzeRequest(BaseModel):
    """Request for AI analysis of a single fund."""
    fund_code: str = Field(..., min_length=6, max_length=6)
    include_predictions: bool = Field(default=True, description="是否包含预测数据")


class AIPortfolioRequest(BaseModel):
    """Request for AI analysis of entire portfolio."""
    include_predictions: bool = Field(default=True, description="是否包含预测数据")


class AIAnalyzeResponse(BaseModel):
    """AI analysis response."""
    fund_code: str
    fund_name: str
    analysis: str = Field(..., description="AI 分析内容 (Markdown 格式)")
    recommendation: Optional[str] = Field(
        None, description="操作建议: buy / hold / sell / wait"
    )
    confidence: Optional[str] = Field(None, description="置信度: high / medium / low")
    key_points: list[str] = Field(default_factory=list, description="关键要点")
    disclaimer: str = Field(
        default="以上分析由AI生成，仅供参考，不构成投资建议。投资有风险，买卖需谨慎。",
        description="免责声明",
    )


class AIPortfolioResponse(BaseModel):
    """AI portfolio analysis response."""
    analysis: str = Field(..., description="AI 分析内容 (Markdown 格式)")
    overall_assessment: Optional[str] = Field(None, description="整体评估")
    risk_level: Optional[str] = Field(None, description="风险等级: low / medium / high")
    suggestions: list[dict] = Field(default_factory=list, description="各基金建议")
    key_points: list[str] = Field(default_factory=list, description="关键要点")
    disclaimer: str = Field(
        default="以上分析由AI生成，仅供参考，不构成投资建议。投资有风险，买卖需谨慎。",
        description="免责声明",
    )
