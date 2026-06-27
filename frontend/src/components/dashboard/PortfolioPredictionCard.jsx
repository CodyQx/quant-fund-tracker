import { TrendingUp, TrendingDown, Target, AlertTriangle } from 'lucide-react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Area,
} from 'recharts'
import { CHART_COLORS } from '../../utils/constants'
import { formatCurrency, formatPercent } from '../../utils/format'

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-lg p-3">
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-sm font-semibold tabular-nums" style={{ color: p.color }}>
          {p.name}: {formatCurrency(p.value)}
        </p>
      ))}
    </div>
  )
}

export default function PortfolioPredictionCard({ data, loading }) {
  if (loading) {
    return (
      <div className="stat-card animate-pulse mb-6">
        <div className="skeleton h-5 w-40 rounded mb-4" />
        <div className="skeleton h-64 w-full rounded" />
      </div>
    )
  }

  if (!data || data.error) {
    return null
  }

  const {
    current_total_value,
    projected_total_value,
    projected_pnl,
    projected_return_pct,
    project_days,
    funds,
    portfolio_projection,
  } = data

  const isUp = projected_pnl >= 0

  // Prepare chart data
  const chartData = portfolio_projection?.map((p) => ({
    date: p.date,
    predicted: p.predicted_value,
  }))

  // Add current value as first point
  if (chartData?.length > 0) {
    chartData.unshift({
      date: '今日',
      predicted: current_total_value,
    })
  }

  return (
    <div className="mb-6">
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <Target className="w-5 h-5 text-emerald-600" />
            投资组合预测
            <span className="text-xs text-slate-400 font-normal">（{project_days}天展望）</span>
          </h3>
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
          <div className="bg-slate-50 rounded-lg p-4">
            <p className="text-xs text-slate-400 mb-1">当前总市值</p>
            <p className="text-lg font-bold text-slate-800 tabular-nums">{formatCurrency(current_total_value)}</p>
          </div>
          <div className="bg-slate-50 rounded-lg p-4">
            <p className="text-xs text-slate-400 mb-1">预测总市值</p>
            <p className="text-lg font-bold text-slate-800 tabular-nums">{formatCurrency(projected_total_value)}</p>
          </div>
          <div className="bg-slate-50 rounded-lg p-4">
            <p className="text-xs text-slate-400 mb-1">预测盈亏</p>
            <p className={`text-lg font-bold tabular-nums flex items-center gap-1 ${isUp ? 'text-emerald-600' : 'text-red-500'}`}>
              {isUp ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
              {formatCurrency(projected_pnl)}
            </p>
          </div>
          <div className="bg-slate-50 rounded-lg p-4">
            <p className="text-xs text-slate-400 mb-1">预测收益率</p>
            <p className={`text-lg font-bold tabular-nums ${isUp ? 'text-emerald-600' : 'text-red-500'}`}>
              {formatPercent(projected_return_pct)}
            </p>
          </div>
        </div>

        {/* Portfolio projection chart */}
        {chartData && chartData.length > 1 && (
          <div>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={chartData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                <defs>
                  <linearGradient id="predGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART_COLORS.accent1} stopOpacity={0.15} />
                    <stop offset="100%" stopColor={CHART_COLORS.accent1} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: CHART_COLORS.text }} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: CHART_COLORS.text }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `¥${(v / 10000).toFixed(1)}万`}
                />
                <Tooltip content={<CustomTooltip />} />
                <Line
                  type="monotone"
                  dataKey="predicted"
                  name="预测市值"
                  stroke={CHART_COLORS.accent1}
                  strokeWidth={2}
                  strokeDasharray="8 4"
                  dot={{ r: 3, fill: CHART_COLORS.accent1 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Individual fund projections */}
        {funds && funds.length > 0 && (
          <div className="mt-6 border-t border-slate-100 pt-4">
            <h4 className="text-sm font-medium text-slate-600 mb-3">各基金预测详情</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="text-left py-2 text-xs text-slate-400 font-medium">基金</th>
                    <th className="text-right py-2 text-xs text-slate-400 font-medium">当前净值</th>
                    <th className="text-right py-2 text-xs text-slate-400 font-medium">当前市值</th>
                    <th className="text-right py-2 text-xs text-slate-400 font-medium">趋势斜率</th>
                    <th className="text-right py-2 text-xs text-slate-400 font-medium">R²</th>
                  </tr>
                </thead>
                <tbody>
                  {funds.map((f) => (
                    <tr key={f.code} className="border-b border-slate-50">
                      <td className="py-2">
                        <p className="text-slate-800 font-medium">{f.name}</p>
                        <p className="text-xs text-slate-400">{f.code}</p>
                      </td>
                      <td className="text-right py-2 tabular-nums text-slate-700">{f.current_nav?.toFixed(4)}</td>
                      <td className="text-right py-2 tabular-nums text-slate-700">{formatCurrency(f.current_value)}</td>
                      <td className={`text-right py-2 tabular-nums font-medium ${f.slope >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                        {f.slope > 0 ? '+' : ''}{f.slope?.toFixed(4)}
                      </td>
                      <td className="text-right py-2 tabular-nums text-slate-500">{f.r_squared?.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
          <AlertTriangle className="w-3 h-3" />
          基于线性回归模型，仅供参考，不构成投资建议
        </div>
      </div>
    </div>
  )
}
