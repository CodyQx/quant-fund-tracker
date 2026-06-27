import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Area, ComposedChart,
} from 'recharts'
import { CHART_COLORS } from '../../utils/constants'
import { formatNav } from '../../utils/format'

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-lg p-3">
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      {payload.filter(p => !p.hidden && p.value != null).map((p, i) => (
        <p key={i} className="text-sm font-semibold tabular-nums" style={{ color: p.color }}>
          {p.name}: {formatNav(p.value)}
        </p>
      ))}
    </div>
  )
}

export default function PredictionChart({ data, loading }) {
  if (loading) {
    return (
      <div className="stat-card animate-pulse">
        <div className="skeleton h-5 w-32 rounded mb-4" />
        <div className="skeleton h-80 w-full rounded" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="stat-card flex items-center justify-center h-80">
        <p className="text-sm text-slate-400">选择模型并点击"开始预测"查看结果</p>
      </div>
    )
  }

  // Handle SMA data
  if (data.model === 'sma') {
    const chartData = data.data
    const smaKeys = Object.keys(chartData[0] || {}).filter((k) => k.startsWith('sma_'))

    return (
      <div className="stat-card">
        <h3 className="text-sm font-semibold text-slate-700 mb-4">移动平均线 (SMA)</h3>
        <ResponsiveContainer width="100%" height={400}>
          <LineChart data={chartData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: CHART_COLORS.text }} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: CHART_COLORS.text }} tickLine={false} domain={['auto', 'auto']} tickFormatter={(v) => v.toFixed(2)} />
            <Tooltip content={<CustomTooltip />} />
            <Line type="monotone" dataKey="nav" name="净值" stroke={CHART_COLORS.primary} strokeWidth={2} dot={false} />
            {smaKeys.map((k, i) => (
              <Line key={k} type="monotone" dataKey={k} name={k.replace('sma_', 'MA')} stroke={[CHART_COLORS.accent1, CHART_COLORS.accent2, CHART_COLORS.accent3, CHART_COLORS.accent4][i]} strokeWidth={1.5} strokeDasharray="5 3" dot={false} connectNulls />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    )
  }

  // Handle EMA data
  if (data.model === 'ema') {
    const chartData = data.data
    const emaKeys = Object.keys(chartData[0] || {}).filter((k) => k.startsWith('ema_'))

    return (
      <div className="stat-card">
        <h3 className="text-sm font-semibold text-slate-700 mb-4">指数移动平均线 (EMA) — 近期权重更高</h3>
        <ResponsiveContainer width="100%" height={400}>
          <LineChart data={chartData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: CHART_COLORS.text }} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: CHART_COLORS.text }} tickLine={false} domain={['auto', 'auto']} tickFormatter={(v) => v.toFixed(2)} />
            <Tooltip content={<CustomTooltip />} />
            <Line type="monotone" dataKey="nav" name="净值" stroke={CHART_COLORS.primary} strokeWidth={2} dot={false} />
            {emaKeys.map((k, i) => (
              <Line key={k} type="monotone" dataKey={k} name={k.replace('ema_', 'EMA')} stroke={[CHART_COLORS.accent1, CHART_COLORS.accent2, CHART_COLORS.accent3, CHART_COLORS.accent4][i]} strokeWidth={1.5} strokeDasharray="5 3" dot={false} connectNulls />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    )
  }

  // Handle RSI data
  if (data.model === 'rsi') {
    const chartData = data.data
    const signal = data.current_signal
    const signalColor = signal === 'buy' ? '#059669' : signal === 'sell' ? '#ef4444' : '#64748b'
    const signalText = signal === 'buy' ? '超卖 — 买入信号' : signal === 'sell' ? '超买 — 卖出信号' : '中性 — 持有'

    return (
      <div className="stat-card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-700">
            RSI 相对强弱指标 (周期={data.period})
          </h3>
          {signal && (
            <span className="px-3 py-1 rounded-full text-xs font-semibold" style={{ backgroundColor: signalColor + '20', color: signalColor }}>
              {signalText}
            </span>
          )}
        </div>
        <ResponsiveContainer width="100%" height={400}>
          <ComposedChart data={chartData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: CHART_COLORS.text }} tickLine={false} />
            <YAxis yAxisId="nav" tick={{ fontSize: 11, fill: CHART_COLORS.text }} tickLine={false} domain={['auto', 'auto']} tickFormatter={(v) => v.toFixed(2)} />
            <YAxis yAxisId="rsi" orientation="right" domain={[0, 100]} tick={{ fontSize: 11, fill: CHART_COLORS.text }} tickLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine yAxisId="rsi" y={70} stroke="#ef4444" strokeDasharray="5 5" strokeWidth={0.5} />
            <ReferenceLine yAxisId="rsi" y={30} stroke="#059669" strokeDasharray="5 5" strokeWidth={0.5} />
            <Line yAxisId="nav" type="monotone" dataKey="nav" name="净值" stroke={CHART_COLORS.primary} strokeWidth={2} dot={false} />
            <Line yAxisId="rsi" type="monotone" dataKey="rsi" name="RSI" stroke={CHART_COLORS.accent1} strokeWidth={1.5} dot={false} connectNulls />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    )
  }

  // Handle exponential smoothing data
  if (data.model === 'exp_smooth') {
    const historical = data.historical
    const projection = data.projection
    const lastActual = historical[historical.length - 1]
    const projPoints = projection.map((p, i) => ({
      date: p.date,
      actual: null,
      fitted: null,
      predicted: p.predicted,
      upper: p.upper_band,
      lower: p.lower_band,
    }))

    // Bridge: last historical point
    if (projPoints.length > 0 && lastActual) {
      projPoints.unshift({
        date: lastActual.date,
        actual: lastActual.actual,
        fitted: lastActual.fitted,
        predicted: lastActual.fitted,
        upper: lastActual.fitted,
        lower: lastActual.fitted,
      })
    }

    const allData = [...historical.map((h) => ({ ...h, predicted: null, upper: null, lower: null })), ...projPoints]

    return (
      <div className="stat-card">
        <h3 className="text-sm font-semibold text-slate-700 mb-2">
          指数平滑预测 (Holt-Winters)
          <span className="text-xs text-slate-400 ml-2">
            α={data.alpha?.toFixed(2)} β={data.beta?.toFixed(2)} 趋势={data.trend_slope > 0 ? '+' : ''}{data.trend_slope?.toFixed(4)}
          </span>
        </h3>
        <ResponsiveContainer width="100%" height={400}>
          <LineChart data={allData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: CHART_COLORS.text }} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: CHART_COLORS.text }} tickLine={false} domain={['auto', 'auto']} tickFormatter={(v) => v.toFixed(2)} />
            <Tooltip content={<CustomTooltip />} />
            <Line type="monotone" dataKey="actual" name="实际净值" stroke={CHART_COLORS.primary} strokeWidth={2} dot={false} connectNulls />
            <Line type="monotone" dataKey="predicted" name="预测" stroke={CHART_COLORS.accent1} strokeWidth={2} strokeDasharray="8 4" dot={false} connectNulls />
            <Line type="monotone" dataKey="upper" name="上界" stroke={CHART_COLORS.accent3} strokeWidth={1} strokeDasharray="3 3" dot={false} connectNulls />
            <Line type="monotone" dataKey="lower" name="下界" stroke={CHART_COLORS.accent3} strokeWidth={1} strokeDasharray="3 3" dot={false} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </div>
    )
  }

  // Handle regression data
  if (data.model === 'linear_regression') {
    const historical = data.historical
    const projection = data.projection
    const lastActual = historical[historical.length - 1]
    const projPoints = projection.map((p) => ({
      date: p.date,
      actual: null,
      fitted: null,
      predicted: p.predicted,
      upper: p.upper_band,
      lower: p.lower_band,
    }))

    if (projPoints.length > 0 && lastActual) {
      projPoints.unshift({
        date: lastActual.date,
        actual: lastActual.actual,
        fitted: lastActual.fitted,
        predicted: lastActual.fitted,
        upper: lastActual.fitted,
        lower: lastActual.fitted,
      })
    }

    const allData = [...historical.map((h) => ({ ...h, predicted: null, upper: null, lower: null })), ...projPoints]

    return (
      <div className="stat-card">
        <h3 className="text-sm font-semibold text-slate-700 mb-2">
          线性回归趋势预测
          <span className="text-xs text-slate-400 ml-2">R² = {data.r_squared?.toFixed(4)}</span>
        </h3>
        <ResponsiveContainer width="100%" height={400}>
          <LineChart data={allData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: CHART_COLORS.text }} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: CHART_COLORS.text }} tickLine={false} domain={['auto', 'auto']} tickFormatter={(v) => v.toFixed(2)} />
            <Tooltip content={<CustomTooltip />} />
            <Line type="monotone" dataKey="actual" name="实际净值" stroke={CHART_COLORS.primary} strokeWidth={2} dot={false} connectNulls />
            <Line type="monotone" dataKey="predicted" name="预测" stroke={CHART_COLORS.accent1} strokeWidth={2} strokeDasharray="8 4" dot={false} connectNulls />
            <Line type="monotone" dataKey="upper" name="上界" stroke={CHART_COLORS.accent3} strokeWidth={1} strokeDasharray="3 3" dot={false} connectNulls />
            <Line type="monotone" dataKey="lower" name="下界" stroke={CHART_COLORS.accent3} strokeWidth={1} strokeDasharray="3 3" dot={false} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </div>
    )
  }

  // Handle simulation data
  if (data.model === 'monte_carlo') {
    return (
      <div className="stat-card">
        <h3 className="text-sm font-semibold text-slate-700 mb-2">
          蒙特卡洛模拟 (1000次)
          <span className="text-xs text-slate-400 ml-2">
            VaR(95%): {(data.var_95 * 100).toFixed(2)}% | 上涨概率: {(data.prob_up * 100).toFixed(0)}%
          </span>
        </h3>
        <ResponsiveContainer width="100%" height={400}>
          <LineChart data={data.projection} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: CHART_COLORS.text }} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: CHART_COLORS.text }} tickLine={false} domain={['auto', 'auto']} tickFormatter={(v) => v.toFixed(2)} />
            <Tooltip content={<CustomTooltip />} />
            <Line type="monotone" dataKey="p50" name="中位数(P50)" stroke={CHART_COLORS.primary} strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="p75" name="P75" stroke={CHART_COLORS.accent1} strokeWidth={1} strokeDasharray="4 4" dot={false} />
            <Line type="monotone" dataKey="p25" name="P25" stroke={CHART_COLORS.accent1} strokeWidth={1} strokeDasharray="4 4" dot={false} />
            <Line type="monotone" dataKey="p95" name="P95" stroke={CHART_COLORS.accent3} strokeWidth={0.5} strokeDasharray="2 4" dot={false} />
            <Line type="monotone" dataKey="p5" name="P5" stroke={CHART_COLORS.accent3} strokeWidth={0.5} strokeDasharray="2 4" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    )
  }

  return null
}
