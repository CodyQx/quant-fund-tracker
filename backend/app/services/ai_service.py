"""
AI analysis service — calls Qwen3-235B via OpenAI-compatible API.
"""
import json
import logging
from typing import Optional

import httpx

from app.config import settings

logger = logging.getLogger("ai_service")

# System prompt for fund analysis
SYSTEM_PROMPT_FUND = """你是一位专业的基金投资分析师，拥有丰富的量化分析经验。你的任务是基于提供的基金数据，给出客观、专业的分析和操作建议。

在分析时请遵循以下原则：
1. 基于数据说话，不凭空猜测
2. 综合考虑历史走势、技术指标、预测模型结果
3. 明确给出操作建议（买入/持有/卖出/观望）并说明理由
4. 指出关键风险点
5. 使用通俗易懂的语言

请按以下结构输出分析：
## 走势分析
（对近期净值走势的简要分析）

## 技术面评估
（基于均线、RSI等指标的分析）

## 预测参考
（如果有预测数据，对预测结果的解读）

## 操作建议
（明确的建议：买入/持有/卖出/观望，以及具体理由）

## 风险提示
（关键风险因素）

最后用一行给出JSON格式的结论：
```json
{"recommendation": "buy|hold|sell|wait", "confidence": "high|medium|low", "key_points": ["要点1", "要点2", "要点3"]}
```
"""

SYSTEM_PROMPT_PORTFOLIO = """你是一位专业的基金投顾，擅长投资组合分析和资产配置。你的任务是基于用户提供的持仓数据，给出客观、专业的组合分析和调仓建议。

在分析时请遵循以下原则：
1. 基于数据说话，不凭空猜测
2. 分析组合的分散化程度和风险敞口
3. 对每只持仓基金给出具体建议
4. 考虑整体资产配置的合理性
5. 使用通俗易懂的语言

请按以下结构输出分析：
## 组合概览
（整体收益、风险、持仓数量等）

## 持仓分析
（对每只基金逐一分析，指出优劣）

## 调仓建议
（具体的加减仓建议和理由）

## 风险提示
（组合层面的风险因素）

最后用一行给出JSON格式的结论：
```json
{"overall_assessment": "优秀|良好|一般|较差", "risk_level": "low|medium|high", "suggestions": [{"fund_code": "代码", "action": "增持|持有|减持|观望", "reason": "理由"}], "key_points": ["要点1", "要点2"]}
```
"""


def _build_fund_prompt(fund_info: dict, history: list[dict], prediction: Optional[dict], holding: Optional[dict]) -> str:
    """Build a prompt for single fund analysis."""
    lines = [
        f"## 基金信息",
        f"- 名称：{fund_info.get('name', '未知')}",
        f"- 代码：{fund_info.get('code', '')}",
        f"- 类型：{fund_info.get('type', '未知')}",
        f"- 最新净值：{fund_info.get('current_nav', '--')} (日期: {fund_info.get('nav_date', '--')})",
    ]

    if fund_info.get('estimate_nav'):
        lines.append(f"- 实时估值：{fund_info['estimate_nav']} (变动: {fund_info.get('estimate_change_pct', 0):.2f}%)")

    # Recent NAV history summary
    if history:
        lines.append(f"\n## 历史净值数据 (近{len(history)}天)")
        lines.append("最近10个交易日净值：")
        recent = history[-10:] if len(history) > 10 else history
        for item in recent:
            change_str = f" ({item.get('change_pct', 0):+.2f}%)" if item.get('change_pct') is not None else ""
            lines.append(f"  {item['date']}: {item['nav']:.4f}{change_str}")

        # Compute some basic stats
        navs = [h['nav'] for h in history if h.get('nav')]
        if len(navs) >= 2:
            total_change = (navs[-1] - navs[0]) / navs[0] * 100
            max_nav = max(navs)
            min_nav = min(navs)
            lines.append(f"\n期间统计：")
            lines.append(f"- 区间涨跌：{total_change:+.2f}%")
            lines.append(f"- 最高净值：{max_nav:.4f}")
            lines.append(f"- 最低净值：{min_nav:.4f}")
            lines.append(f"- 当前距最高：{(navs[-1] - max_nav) / max_nav * 100:+.2f}%")
            lines.append(f"- 当前距最低：{(navs[-1] - min_nav) / min_nav * 100:+.2f}%")

    # Prediction data
    if prediction:
        lines.append(f"\n## 预测模型结果")
        model = prediction.get('model', 'unknown')
        lines.append(f"- 模型类型：{model}")
        if model == 'linear_regression':
            lines.append(f"- R²：{prediction.get('r_squared', '--')}")
            lines.append(f"- 趋势方向：{prediction.get('trend_direction', '--')}")
            forecast = prediction.get('forecast', [])
            if forecast:
                lines.append(f"- 预测期末净值：{forecast[-1]:.4f}" if isinstance(forecast[-1], (int, float)) else f"- 预测期：{len(forecast)}天")
        elif model == 'exp_smooth':
            forecast = prediction.get('forecast', [])
            if forecast:
                lines.append(f"- 预测期末净值：{forecast[-1]:.4f}" if isinstance(forecast[-1], (int, float)) else f"- 预测期：{len(forecast)}天")
            lines.append(f"- 平滑参数：alpha={prediction.get('alpha', '--')}, beta={prediction.get('beta', '--')}")
        elif model == 'monte_carlo':
            lines.append(f"- 上涨概率：{prediction.get('up_probability', '--')}%")
            lines.append(f"- VaR (95%)：{prediction.get('var_95', '--')}")
            lines.append(f"- 预期收益：{prediction.get('expected_return', '--')}%")

    # Holding info
    if holding:
        lines.append(f"\n## 用户持仓信息")
        lines.append(f"- 买入日期：{holding.get('purchase_date', '--')}")
        lines.append(f"- 买入净值：{holding.get('purchase_nav', '--')}")
        lines.append(f"- 持有份额：{holding.get('shares', '--')}")
        lines.append(f"- 投入金额：{holding.get('amount', '--')}元")
        lines.append(f"- 当前市值：{holding.get('current_value', '--')}元")
        lines.append(f"- 浮动盈亏：{holding.get('pnl', '--')}元 ({holding.get('pnl_pct', '--')}%)")

    return "\n".join(lines)


def _build_portfolio_prompt(portfolio: dict) -> str:
    """Build a prompt for portfolio analysis."""
    lines = [
        "## 投资组合概况",
        f"- 总投资额：{portfolio.get('total_investment', 0):.2f}元",
        f"- 当前市值：{portfolio.get('current_value', 0):.2f}元",
        f"- 总盈亏：{portfolio.get('total_pnl', 0):+.2f}元",
        f"- 总收益率：{portfolio.get('total_pnl_pct', 0):+.2f}%",
        f"- 持仓数量：{len(portfolio.get('holdings', []))}只",
    ]

    holdings = portfolio.get('holdings', [])
    if holdings:
        lines.append(f"\n## 持仓明细")
        for i, h in enumerate(holdings):
            lines.append(f"\n### {i+1}. {h.get('fund_name', '未知')} ({h.get('fund_code', '')})")
            lines.append(f"- 类型：{h.get('fund_type', '未知')}")
            lines.append(f"- 买入日期：{h.get('purchase_date', '--')}")
            lines.append(f"- 买入净值：{h.get('purchase_nav', '--')}")
            lines.append(f"- 投入金额：{h.get('amount', 0):.2f}元")
            lines.append(f"- 当前市值：{h.get('current_value', 0):.2f}元")
            lines.append(f"- 盈亏：{h.get('pnl', 0):+.2f}元 ({h.get('pnl_pct', 0):+.2f}%)")
            if h.get('is_trading') and h.get('estimate_change_pct'):
                lines.append(f"- 实时涨跌：{h['estimate_change_pct']:+.2f}%")

    return "\n".join(lines)


async def call_llm(system_prompt: str, user_prompt: str, temperature: float = 0.7, max_tokens: int = 2048) -> str:
    """Call the Qwen3 LLM API and return the response text."""
    if not settings.ai_api_url or not settings.ai_api_key:
        raise ValueError("AI API not configured. Set AI_API_URL and AI_API_KEY in .env")

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]

    payload = {
        "model": settings.ai_model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }

    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {settings.ai_api_key}",
    }

    logger.info(f"Calling LLM API: {settings.ai_api_url}")

    async with httpx.AsyncClient(timeout=120.0) as client:
        resp = await client.post(settings.ai_api_url, json=payload, headers=headers)
        resp.raise_for_status()
        data = resp.json()

    # OpenAI-compatible response format: choices[0].message.content
    try:
        content = data["choices"][0]["message"]["content"]
        logger.info(f"LLM response received, {len(content)} chars")
        return content
    except (KeyError, IndexError) as e:
        logger.error(f"Unexpected LLM response format: {data}")
        raise ValueError(f"Failed to parse LLM response: {e}")


def _parse_fund_response(text: str) -> dict:
    """Try to extract the JSON conclusion from the AI response."""
    result = {
        "analysis": text,
        "recommendation": None,
        "confidence": None,
        "key_points": [],
    }

    # Try to extract JSON block
    import re
    # Match ```json ... ``` or just JSON at the end
    json_match = re.search(r'```json\s*\n?(.*?)\n?```', text, re.DOTALL)
    if not json_match:
        # Try to find JSON object at the end
        json_match = re.search(r'\{[^}]+\}', text)

    if json_match:
        try:
            parsed = json.loads(json_match.group(1) if json_match.lastindex else json_match.group(0))
            result["recommendation"] = parsed.get("recommendation")
            result["confidence"] = parsed.get("confidence")
            result["key_points"] = parsed.get("key_points", [])
        except (json.JSONDecodeError, AttributeError):
            logger.warning("Failed to parse JSON from AI response")

    return result


def _parse_portfolio_response(text: str) -> dict:
    """Try to extract structured data from portfolio analysis."""
    result = {
        "analysis": text,
        "overall_assessment": None,
        "risk_level": None,
        "suggestions": [],
        "key_points": [],
    }

    import re
    json_match = re.search(r'```json\s*\n?(.*?)\n?```', text, re.DOTALL)
    if not json_match:
        json_match = re.search(r'\{[^}]+\}', text)

    if json_match:
        try:
            parsed = json.loads(json_match.group(1) if json_match.lastindex else json_match.group(0))
            result["overall_assessment"] = parsed.get("overall_assessment")
            result["risk_level"] = parsed.get("risk_level")
            result["suggestions"] = parsed.get("suggestions", [])
            result["key_points"] = parsed.get("key_points", [])
        except (json.JSONDecodeError, AttributeError):
            logger.warning("Failed to parse JSON from portfolio AI response")

    return result
