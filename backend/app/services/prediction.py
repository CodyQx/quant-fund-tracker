import numpy as np
from scipy import stats
from datetime import date, timedelta


def compute_sma(nav_list: list[float], periods: list[int]) -> list[dict]:
    """Compute Simple Moving Averages for NAV data."""
    if not nav_list or len(nav_list) < 2:
        return []

    arr = np.array(nav_list, dtype=np.float64)
    results = []

    for i in range(len(arr)):
        entry = {"index": i, "nav": float(arr[i])}
        for p in periods:
            if i + 1 >= p:
                entry[f"sma_{p}"] = round(float(np.mean(arr[i - p + 1 : i + 1])), 4)
            else:
                entry[f"sma_{p}"] = None
        results.append(entry)

    return results


def compute_ema(nav_list: list[float], periods: list[int]) -> list[dict]:
    """Compute Exponential Moving Averages — gives more weight to recent prices."""
    if not nav_list or len(nav_list) < 2:
        return []

    arr = np.array(nav_list, dtype=np.float64)
    results = []

    for i in range(len(arr)):
        entry = {"index": i, "nav": float(arr[i])}
        for p in periods:
            if i + 1 >= p:
                # Use simple average as seed, then EMA formula
                if i + 1 == p or i == 0:
                    seed = float(np.mean(arr[: i + 1]))
                    entry[f"ema_{p}"] = round(seed, 4)
                else:
                    multiplier = 2.0 / (p + 1)
                    prev_ema = results[i - 1].get(f"ema_{p}", entry["nav"])
                    if prev_ema is None:
                        prev_ema = entry["nav"]
                    entry[f"ema_{p}"] = round(
                        float(arr[i]) * multiplier + prev_ema * (1 - multiplier), 4
                    )
            else:
                entry[f"ema_{p}"] = None
        results.append(entry)

    return results


def compute_rsi(nav_list: list[float], period: int = 14) -> list[dict]:
    """Compute RSI (Relative Strength Index) adapted for fund NAV.

    Uses daily NAV changes instead of price gains/losses.
    Returns RSI values and buy/sell signals.
    """
    if not nav_list or len(nav_list) < period + 1:
        return []

    arr = np.array(nav_list, dtype=np.float64)
    changes = np.diff(arr)
    gains = np.where(changes > 0, changes, 0.0)
    losses = np.where(changes < 0, -changes, 0.0)

    results = []
    for i in range(len(arr)):
        entry = {"index": i, "nav": float(arr[i])}
        if i < period:
            entry["rsi"] = None
            entry["signal"] = None
        else:
            # Average gains and losses
            avg_gain = float(np.mean(gains[i - period : i]))
            avg_loss = float(np.mean(losses[i - period : i]))
            if avg_loss < 1e-10:
                entry["rsi"] = 100.0
            else:
                rs = avg_gain / avg_loss
                entry["rsi"] = round(100.0 - 100.0 / (1.0 + rs), 2)

            # Signal: RSI < 30 oversold (buy), RSI > 70 overbought (sell)
            if entry["rsi"] < 30:
                entry["signal"] = "buy"
            elif entry["rsi"] > 70:
                entry["signal"] = "sell"
            else:
                entry["signal"] = "hold"
        results.append(entry)

    return results


def exponential_smoothing_predict(
    nav_list: list[float],
    dates: list[str],
    lookback_days: int = 90,
    project_days: int = 30,
    alpha: float = None,
) -> dict:
    """Holt-Winters style double exponential smoothing.

    Captures both level AND trend. Auto-optimizes alpha/beta if not provided.
    """
    if len(nav_list) < 10:
        return {"error": "数据不足，至少需要10个交易日数据"}

    data_nav = nav_list[-lookback_days:] if len(nav_list) > lookback_days else nav_list
    data_dates = dates[-lookback_days:] if len(dates) > lookback_days else dates
    arr = np.array(data_nav, dtype=np.float64)

    # Auto-optimize smoothing parameters (simple grid search)
    if alpha is None:
        best_params = _optimize_smoothing(arr)
        alpha = best_params["alpha"]
        beta = best_params["beta"]
    else:
        beta = 0.1

    # Double exponential smoothing
    n = len(arr)
    level = np.zeros(n)
    trend = np.zeros(n)
    fitted = np.zeros(n)

    # Initial values
    level[0] = arr[0]
    trend[0] = arr[1] - arr[0] if n > 1 else 0.0

    for t in range(1, n):
        level[t] = alpha * arr[t] + (1 - alpha) * (level[t - 1] + trend[t - 1])
        trend[t] = beta * (level[t] - level[t - 1]) + (1 - beta) * trend[t - 1]
        fitted[t] = level[t - 1] + trend[t - 1]

    # Historical data
    historical = []
    for i in range(n):
        historical.append({
            "date": data_dates[i],
            "actual": round(float(arr[i]), 4),
            "fitted": round(float(fitted[i]) if i > 0 else float(arr[i]), 4),
        })

    # Projection
    projection = []
    last_date = date.fromisoformat(data_dates[-1])
    project_days = min(project_days, 60)
    last_level = float(level[-1])
    last_trend = float(trend[-1])

    # Compute residual std for confidence bands
    residuals = arr[1:] - fitted[1:]
    residual_std = float(np.std(residuals, ddof=2)) if len(residuals) > 2 else 0.001

    day_count = 0
    current_date = last_date
    while day_count < project_days:
        current_date = current_date + timedelta(days=1)
        if current_date.weekday() >= 5:
            continue
        day_count += 1
        predicted = last_level + day_count * last_trend
        band = 1.96 * residual_std * np.sqrt(day_count)

        projection.append({
            "date": current_date.isoformat(),
            "predicted": round(predicted, 4),
            "upper_band": round(predicted + band, 4),
            "lower_band": round(predicted - band, 4),
        })

    return {
        "alpha": round(alpha, 4),
        "beta": round(beta, 4),
        "trend_slope": round(last_trend, 6),
        "historical": historical,
        "projection": projection,
    }


def _optimize_smoothing(arr: np.ndarray, n_trials: int = 21) -> dict:
    """Grid search for optimal alpha and beta."""
    best_mse = float("inf")
    best = {"alpha": 0.3, "beta": 0.1}

    for alpha in np.linspace(0.1, 0.9, n_trials):
        for beta in np.linspace(0.05, 0.5, int(n_trials / 2)):
            mse = _smoothing_mse(arr, alpha, beta)
            if mse < best_mse:
                best_mse = mse
                best = {"alpha": round(float(alpha), 4), "beta": round(float(beta), 4)}

    return best


def _smoothing_mse(arr: np.ndarray, alpha: float, beta: float) -> float:
    """Compute MSE for given smoothing parameters."""
    n = len(arr)
    level = arr[0]
    trend = arr[1] - arr[0] if n > 1 else 0.0
    mse = 0.0

    for t in range(1, n):
        forecast = level + trend
        mse += (arr[t] - forecast) ** 2
        new_level = alpha * arr[t] + (1 - alpha) * (level + trend)
        trend = beta * (new_level - level) + (1 - beta) * trend
        level = new_level

    return float(mse / (n - 1))


def linear_regression_predict(
    nav_list: list[float],
    dates: list[str],
    lookback_days: int = 90,
    project_days: int = 30,
) -> dict:
    """Linear regression trend prediction with confidence bands."""
    if len(nav_list) < 10:
        return {"error": "数据不足，至少需要10个交易日数据"}

    # Use at most lookback_days
    data_nav = nav_list[-lookback_days:] if len(nav_list) > lookback_days else nav_list
    data_dates = dates[-lookback_days:] if len(dates) > lookback_days else dates

    x = np.arange(len(data_nav), dtype=np.float64)
    y = np.array(data_nav, dtype=np.float64)

    # Linear regression
    slope, intercept, r_value, p_value, std_err = stats.linregress(x, y)
    r_squared = r_value ** 2

    # Fitted values
    fitted = slope * x + intercept

    # Residual standard error
    residuals = y - fitted
    residual_std = np.std(residuals, ddof=2)

    # Historical fitted data
    historical = []
    for i in range(len(data_nav)):
        historical.append({
            "date": data_dates[i],
            "actual": round(float(y[i]), 4),
            "fitted": round(float(fitted[i]), 4),
        })

    # Projection with widening confidence bands
    projection = []
    last_date = date.fromisoformat(data_dates[-1])
    project_days = min(project_days, 60)  # Cap at 60 days

    day_count = 0
    current_date = last_date
    while day_count < project_days:
        current_date = current_date + timedelta(days=1)
        if current_date.weekday() >= 5:  # Skip weekends
            continue
        day_count += 1
        xi = len(data_nav) + day_count
        predicted = slope * xi + intercept
        # Widening band: standard error increases with projection distance
        band_width = 1.96 * residual_std * np.sqrt(1 + (xi - x.mean())**2 / np.sum((x - x.mean())**2))
        upper = predicted + band_width
        lower = predicted - band_width

        projection.append({
            "date": current_date.isoformat(),
            "predicted": round(float(predicted), 4),
            "upper_band": round(float(upper), 4),
            "lower_band": round(float(lower), 4),
        })

    return {
        "slope": round(float(slope), 6),
        "intercept": round(float(intercept), 4),
        "r_squared": round(float(r_squared), 4),
        "historical": historical,
        "projection": projection,
    }


def monte_carlo_simulation(
    nav_list: list[float],
    project_days: int = 30,
    simulations: int = 1000,
    lookback_days: int = 90,
) -> dict:
    """Monte Carlo simulation based on historical log returns."""
    if len(nav_list) < 30:
        return {"error": "数据不足，至少需要30个交易日数据"}

    data_nav = nav_list[-lookback_days:] if len(nav_list) > lookback_days else nav_list
    arr = np.array(data_nav, dtype=np.float64)

    # Daily log returns
    log_returns = np.log(arr[1:] / arr[:-1])
    mu = float(np.mean(log_returns))
    sigma = float(np.std(log_returns, ddof=1))

    if sigma < 0.0001:
        sigma = 0.0001  # Minimum volatility clamp

    last_nav = arr[-1]
    project_days = min(project_days, 60)

    # Run simulations
    np.random.seed(42)
    sim_results = np.zeros((project_days, simulations), dtype=np.float64)

    for s in range(simulations):
        random_returns = np.random.normal(mu, sigma, project_days)
        prices = last_nav * np.exp(np.cumsum(random_returns))
        sim_results[:, s] = prices

    # Compute percentiles for each day
    percentiles = [5, 25, 50, 75, 95]
    projection = []

    last_date = date.today()
    day_count = 0
    current_date = last_date
    proj_idx = 0

    while day_count < project_days:
        current_date = current_date + timedelta(days=1)
        if current_date.weekday() >= 5:
            continue

        pct_values = np.percentile(sim_results[day_count], percentiles)
        entry = {"date": current_date.isoformat()}
        for p, name in zip([5, 25, 50, 75, 95], ["p5", "p25", "p50", "p75", "p95"]):
            entry[name] = round(float(pct_values[percentiles.index(p)]), 4)
        projection.append(entry)
        day_count += 1

    # VaR 95%: 5th percentile of terminal values
    terminal_values = sim_results[-1, :]
    var_95 = round(float((np.percentile(terminal_values, 5) - last_nav) / last_nav), 4)

    # Additional risk metrics
    terminal_mean = float(np.mean(terminal_values))
    prob_up = round(float(np.sum(terminal_values > last_nav) / simulations), 4)

    return {
        "historical_return_mean": round(mu, 6),
        "historical_return_std": round(sigma, 6),
        "projection": projection,
        "var_95": var_95,
        "expected_terminal_nav": round(terminal_mean, 4),
        "prob_up": prob_up,
    }


def portfolio_prediction(
    fund_nav_lists: list[dict],
    project_days: int = 30,
    lookback_days: int = 90,
) -> dict:
    """Aggregate predictions from multiple funds into a portfolio-level forecast.

    Args:
        fund_nav_lists: list of dicts, each with:
            - code: fund code
            - name: fund name
            - shares: holding shares
            - nav_list: list of historical NAVs
            - dates: list of date strings
    """
    if not fund_nav_lists:
        return {"error": "无持仓数据"}

    project_days = min(project_days, 60)
    all_projections = []
    fund_details = []

    for fund_data in fund_nav_lists:
        nav_list = fund_data["nav_list"]
        dates = fund_data["dates"]
        shares = fund_data["shares"]
        code = fund_data["code"]
        name = fund_data["name"]

        if len(nav_list) < 10:
            continue

        # Run linear regression for each fund
        data_nav = nav_list[-lookback_days:] if len(nav_list) > lookback_days else nav_list
        data_dates = dates[-lookback_days:] if len(dates) > lookback_days else dates

        x = np.arange(len(data_nav), dtype=np.float64)
        y = np.array(data_nav, dtype=np.float64)

        slope, intercept, r_value, p_value, std_err = stats.linregress(x, y)
        r_squared = r_value ** 2

        # Generate projection
        last_date = date.fromisoformat(data_dates[-1])
        current_date = last_date
        fund_proj = []
        day_count = 0

        while day_count < project_days:
            current_date = current_date + timedelta(days=1)
            if current_date.weekday() >= 5:
                continue
            day_count += 1
            xi = len(data_nav) + day_count
            predicted = slope * xi + intercept
            fund_proj.append({
                "date": current_date.isoformat(),
                "predicted_nav": round(float(predicted), 4),
                "predicted_value": round(float(predicted * shares), 2),
            })

        all_projections.append(fund_proj)
        fund_details.append({
            "code": code,
            "name": name,
            "shares": shares,
            "current_nav": float(nav_list[-1]),
            "current_value": round(float(nav_list[-1] * shares), 2),
            "slope": round(float(slope), 6),
            "r_squared": round(float(r_squared), 4),
            "projection": fund_proj,
        })

    # Aggregate by date: sum portfolio values across all funds
    aggregated = {}
    for fund_proj in all_projections:
        for entry in fund_proj:
            d = entry["date"]
            if d not in aggregated:
                aggregated[d] = 0.0
            aggregated[d] += entry["predicted_value"]

    # Sort by date
    sorted_dates = sorted(aggregated.keys())
    portfolio_projection = [
        {"date": d, "predicted_value": round(aggregated[d], 2)}
        for d in sorted_dates
    ]

    # Current total value
    current_total = sum(fd["current_value"] for fd in fund_details)
    final_projected = portfolio_projection[-1]["predicted_value"] if portfolio_projection else current_total
    projected_pnl = round(final_projected - current_total, 2)
    projected_return = round(projected_pnl / current_total * 100, 2) if current_total > 0 else 0.0

    return {
        "current_total_value": round(current_total, 2),
        "projected_total_value": round(final_projected, 2),
        "projected_pnl": projected_pnl,
        "projected_return_pct": projected_return,
        "project_days": project_days,
        "funds": fund_details,
        "portfolio_projection": portfolio_projection,
    }
