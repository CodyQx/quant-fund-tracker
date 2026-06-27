import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { CHART_COLORS } from '../../utils/constants'
import { formatCurrency, formatPercent } from '../../utils/format'

const DONUT_COLORS = [CHART_COLORS.primary, CHART_COLORS.accent1, CHART_COLORS.accent2, CHART_COLORS.accent3, CHART_COLORS.accent4, CHART_COLORS.danger]

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-lg p-3">
      <p className="text-xs font-medium text-slate-700">{d.name}</p>
      <p className="text-sm font-semibold text-slate-900">{formatCurrency(d.value)}</p>
      <p className="text-xs text-slate-500">{formatPercent(d.pct)}</p>
    </div>
  )
}

export default function AllocationDonut({ holdings }) {
  if (!holdings?.length) return null

  const total = holdings.reduce((sum, h) => sum + (h.current_value || 0), 0)
  const data = holdings
    .filter((h) => h.current_value > 0)
    .map((h) => ({
      name: h.fund_name || h.fund_code,
      value: h.current_value,
      pct: total > 0 ? (h.current_value / total * 100) : 0,
    }))

  return (
    <div className="stat-card">
      <h3 className="text-sm font-semibold text-slate-700 mb-4">持仓配置</h3>
      <ResponsiveContainer width="100%" height={280}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={100}
            paddingAngle={2}
            dataKey="value"
          >
            {data.map((_, i) => (
              <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend
            formatter={(value) => (
              <span className="text-xs text-slate-600">{value}</span>
            )}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}
