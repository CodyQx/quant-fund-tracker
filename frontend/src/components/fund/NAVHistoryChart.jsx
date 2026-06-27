import { useState } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts'
import { CHART_COLORS, SMA_PERIODS, SMA_COLORS } from '../../utils/constants'
import { formatNav } from '../../utils/format'

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-lg p-3">
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      {payload.filter(p => !p.hidden).map((p, i) => (
        <p key={i} className="text-sm font-semibold tabular-nums" style={{ color: p.color }}>
          {p.name}: {formatNav(p.value)}
        </p>
      ))}
    </div>
  )
}

export default function NAVHistoryChart({ navData, smaData, loading }) {
  const [activeSMAs, setActiveSMAs] = useState(new Set())

  const toggleSMA = (period) => {
    setActiveSMAs((prev) => {
      const next = new Set(prev)
      if (next.has(period)) next.delete(period)
      else next.add(period)
      return next
    })
  }

  if (loading) {
    return (
      <div className="stat-card animate-pulse">
        <div className="skeleton h-5 w-32 rounded mb-4" />
        <div className="skeleton h-80 w-full rounded" />
      </div>
    )
  }

  // Build merged data
  const chartData = navData.map((item, i) => ({
    ...item,
    nav: item.nav,
    ...(smaData?.[i] || {}),
  }))

  return (
    <div className="stat-card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-700">历史净值走势</h3>
        <div className="flex items-center gap-2">
          {SMA_PERIODS.map((p) => (
            <button
              key={p}
              onClick={() => toggleSMA(p)}
              className={`px-2 py-1 rounded-md text-xs font-medium transition-colors ${
                activeSMAs.has(p)
                  ? 'text-white'
                  : 'text-slate-500 bg-slate-100 hover:bg-slate-200'
              }`}
              style={activeSMAs.has(p) ? { backgroundColor: SMA_COLORS[p] } : {}}
            >
              MA{p}
            </button>
          ))}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={400}>
        <LineChart data={chartData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: CHART_COLORS.text }}
            tickLine={false}
            axisLine={{ stroke: CHART_COLORS.grid }}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fontSize: 11, fill: CHART_COLORS.text }}
            tickLine={false}
            axisLine={false}
            domain={['auto', 'auto']}
            tickFormatter={(v) => v.toFixed(2)}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend />
          <Line
            type="monotone"
            dataKey="nav"
            name="净值"
            stroke={CHART_COLORS.primary}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: CHART_COLORS.primary }}
          />
          {SMA_PERIODS.filter((p) => activeSMAs.has(p)).map((p) => (
            <Line
              key={p}
              type="monotone"
              dataKey={`sma_${p}`}
              name={`MA${p}`}
              stroke={SMA_COLORS[p]}
              strokeWidth={1.5}
              strokeDasharray="5 3"
              dot={false}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
