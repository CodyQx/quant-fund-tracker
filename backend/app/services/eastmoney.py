import re
import json
import time
import httpx
from decimal import Decimal
from datetime import date, datetime

from app.utils.cache import fund_cache, search_cache, estimate_cache

BASE_SEARCH_URL = "https://fundsuggest.eastmoney.com/FundSearch/api/FundSearchAPI.ashx"
BASE_ESTIMATE_URL = "https://fundgz.1234567.com.cn/js/{code}.js"
BASE_HISTORY_URL = "https://api.fund.eastmoney.com/f10/lsjz"
BASE_INFO_URL = "https://fund.eastmoney.com/pingzhongdata/{code}.js"

COMMON_HEADERS = {
    "Referer": "https://fund.eastmoney.com/",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
}

HISTORY_HEADERS = {
    "Referer": "https://fundf10.eastmoney.com/",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
}

# Rate limiting: small delay between external calls
_last_request_time = 0.0


def _rate_limit():
    global _last_request_time
    elapsed = time.time() - _last_request_time
    if elapsed < 0.3:
        time.sleep(0.3 - elapsed)
    _last_request_time = time.time()


def search_funds(keyword: str) -> list[dict]:
    """Search funds by keyword. Returns list of {code, name, type}."""
    import logging
    logger = logging.getLogger("eastmoney")

    cache_key = f"search_{keyword.lower()}"
    cached = search_cache.get(cache_key)
    if cached:
        return cached

    _rate_limit()

    results = []

    # If keyword looks like a fund code (6 digits), try direct lookup first
    if keyword.isdigit() and len(keyword) == 6:
        direct = _lookup_by_code(keyword, logger)
        if direct:
            results = direct

    # Try search APIs
    if not results:
        results = _search_fundsuggest(keyword, logger)
    if not results:
        results = _search_ttjj(keyword, logger)

    if results:
        search_cache.set(cache_key, results)
    return results


def _lookup_by_code(code: str, logger) -> list[dict]:
    """Directly look up a fund by code via estimate API."""
    try:
        estimate = get_fund_estimate(code)
        if estimate and estimate.get("name"):
            return [{
                "code": estimate["code"],
                "name": estimate["name"],
                "type": "",
            }]
    except Exception as e:
        logger.warning(f"Direct code lookup failed: {e}")
    return []


def _search_fundsuggest(keyword: str, logger) -> list[dict]:
    """Search via fundsuggest API."""
    try:
        resp = httpx.get(
            BASE_SEARCH_URL,
            params={"callback": "", "m": "1", "key": keyword},
            headers=COMMON_HEADERS,
            timeout=10.0,
        )
        resp.raise_for_status()
        data = resp.json()
        if data.get("ErrCode") != 0:
            logger.warning(f"FundSuggest ErrCode: {data.get('ErrCode')}")
            return []

        results = []
        for item in data.get("Datas", []):
            results.append({
                "code": item.get("CODE", ""),
                "name": item.get("NAME", ""),
                "type": item.get("CATEGORYDESC", ""),
            })
        return results
    except Exception as e:
        logger.warning(f"FundSuggest search failed: {e}")
        return []


def _search_ttjj(keyword: str, logger) -> list[dict]:
    """Search via 天天基金 mobile API as fallback."""
    try:
        resp = httpx.get(
            "https://fundmobapi.eastmoney.com/FundSearch/api/FundSearchAPI.ashx",
            params={"m": "1", "key": keyword, "callback": ""},
            headers={**COMMON_HEADERS, "Host": "fundmobapi.eastmoney.com"},
            timeout=10.0,
        )
        resp.raise_for_status()
        text = resp.text.strip()

        # Strip JSONP wrapper: (json)
        if text.startswith("("):
            text = text[1:]
        if text.endswith(")"):
            text = text[:-1]

        data = json.loads(text)
        if data.get("ErrCode") != 0:
            return []

        results = []
        for item in data.get("Datas", []):
            code = item.get("FCODE") or item.get("CODE", "")
            name = item.get("SHORTNAME") or item.get("NAME", "")
            ftype = item.get("FTYPE") or item.get("CATEGORYDESC", "")
            if code and name:
                results.append({"code": code, "name": name, "type": ftype})
        return results
    except Exception as e:
        logger.warning(f"TTJJ search failed: {e}")
        return []


def is_trading_time() -> bool:
    """Check if currently in A-share trading hours (Mon-Fri 9:30-15:00)."""
    now = datetime.now()
    if now.weekday() >= 5:
        return False
    morning_start = now.replace(hour=9, minute=30, second=0, microsecond=0)
    afternoon_end = now.replace(hour=15, minute=0, second=0, microsecond=0)
    return morning_start <= now <= afternoon_end


def _get_best_nav(confirmed_nav: float, estimate_nav: float) -> float:
    """
    Determine the best NAV to use for valuation.
    - If estimate_nav > 0 (real-time estimate available), prefer it
    - Otherwise fall back to confirmed NAV (dwjz)
    """
    if estimate_nav > 0:
        return estimate_nav
    return confirmed_nav


def get_fund_estimate(code: str) -> dict | None:
    """Get real-time fund NAV estimate."""
    cache_key = f"estimate_{code}"
    cached = estimate_cache.get(cache_key)
    if cached:
        return cached

    _rate_limit()
    try:
        resp = httpx.get(
            BASE_ESTIMATE_URL.format(code=code),
            timeout=10.0,
        )
        resp.raise_for_status()
        text = resp.text
        # Parse JSONP: jsonpgz({...})
        match = re.search(r"jsonpgz\((\{.*?\})\)", text, re.DOTALL)
        if not match:
            return None

        data = json.loads(match.group(1))
        confirmed_nav = float(data.get("dwjz", 0))
        estimate_nav = float(data.get("gsz", 0))
        estimate_change = float(data.get("gszzl", 0))
        estimate_time = data.get("gztime", "")

        result = {
            "code": data.get("fundcode", code),
            "name": data.get("name", ""),
            "nav_date": data.get("jzrq", ""),
            "current_nav": confirmed_nav,           # always the confirmed NAV (dwjz)
            "estimate_nav": estimate_nav,            # real-time estimate (gsz)
            "estimate_change_pct": estimate_change,
            "estimate_time": estimate_time,
            "best_nav": _get_best_nav(confirmed_nav, estimate_nav),  # best available value
            "is_trading": is_trading_time() and estimate_nav > 0,
        }
        estimate_cache.set(cache_key, result)
        return result
    except Exception:
        return None


def get_fund_history(
    code: str,
    page: int = 1,
    page_size: int = 100,
    start_date: str = None,
    end_date: str = None,
) -> dict:
    """Get historical NAV data for a fund."""
    _rate_limit()
    params = {
        "fundCode": code,
        "pageIndex": page,
        "pageSize": page_size,
    }
    if start_date:
        params["startDate"] = start_date
    if end_date:
        params["endDate"] = end_date

    try:
        resp = httpx.get(
            BASE_HISTORY_URL,
            params=params,
            headers=HISTORY_HEADERS,
            timeout=15.0,
        )
        resp.raise_for_status()
        data = resp.json()
        if data.get("ErrCode") != 0:
            return {"data": [], "total": 0, "page": page, "page_size": page_size}

        result_data = data.get("Data", {})
        items = []
        for item in result_data.get("LSJZList", []):
            nav_val = float(item.get("DWJZ", 0)) if item.get("DWJZ") else 0.0
            acc_val = float(item.get("LJJZ", 0)) if item.get("LJJZ") else None
            change = float(item.get("JZZZL", 0)) if item.get("JZZZL") else None

            if nav_val == 0:
                continue

            items.append({
                "date": item.get("FSRQ", ""),
                "nav": nav_val,
                "accumulated_nav": acc_val,
                "change_pct": change,
            })

        return {
            "data": items,
            "total": result_data.get("TotalCount", 0),
            "page": result_data.get("PageIndex", page),
            "page_size": result_data.get("PageSize", page_size),
        }
    except Exception:
        return {"data": [], "total": 0, "page": page, "page_size": page_size}
