import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { CHART_COLORS } from '../../utils/constants'
import { formatCurrency } from '../../utils/format'

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-lg p-3">
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-sm font-semibold" style={{ color: p.color }}>
          {formatCurrency(p.value)}
        </p>
      ))}
    </div>
  )
}

export default function PortfolioChart({ holdings }) {
  // Reconstruct portfolio value over time from holdings
  // For now, generate a simple dataset from holdings data
  if (!holdings?.length) return null

  const data = holdings
    .filter((h) => h.current_value != null)
    .map((h) => ({
      name: h.fund_name || h.fund_code,
      value: h.current_value,
      pnl: h.pnl,
    }))
    .sort((a, b) => b.value - a.value)

  return (
    <div className="stat-card">
      <h3 className="text-sm font-semibold text-slate-700 mb-4">持仓市值分布</h3>
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={data} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
          <defs>
            <linearGradient id="valueGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART_COLORS.primary} stopOpacity={0.2} />
              <stop offset="100%" stopColor={CHART_COLORS.primary} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 12, fill: CHART_COLORS.text }}
            tickLine={false}
            axisLine={{ stroke: CHART_COLORS.grid }}
          />
          <YAxis
            tick={{ fontSize: 12, fill: CHART_COLORS.text }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `¥${(v / 1000).toFixed(0)}k`}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="value"
            stroke={CHART_COLORS.primary}
            strokeWidth={2}
            fill="url(#valueGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
