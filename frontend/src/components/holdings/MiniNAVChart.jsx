import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from 'recharts'
import client from '../../api/client'
import { CHART_COLORS } from '../../utils/constants'
import { formatNav } from '../../utils/format'

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-lg p-2.5">
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-sm font-semibold tabular-nums" style={{ color: p.color }}>
          {p.name}: {formatNav(p.value)}
        </p>
      ))}
    </div>
  )
}

export default function MiniNAVChart({ fundCode, fundName }) {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [totalCount, setTotalCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function fetchHistory() {
      setLoading(true)
      setError(null)
      try {
        const res = await client.get(`/funds/${fundCode}/history`, {
          params: { page_size: 60 },
        })
        if (!cancelled) {
          const items = res.data.data || []
          setData(items.reverse()) // show oldest → newest
          setTotalCount(res.data.total || items.length)
        }
      } catch (err) {
        if (!cancelled) {
          setError('加载历史数据失败')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchHistory()
    return () => { cancelled = true }
  }, [fundCode])

  if (loading) {
    return (
      <div className="animate-pulse space-y-2">
        <div className="h-4 w-24 bg-slate-200 rounded" />
        <div className="h-48 w-full bg-slate-100 rounded-lg" />
      </div>
    )
  }

  if (error) {
    return <p className="text-xs text-slate-400 py-2">{error}</p>
  }

  if (!data.length) {
    return <p className="text-xs text-slate-400 py-2">暂无历史数据</p>
  }

  const navChange = data.length >= 2
    ? ((data[data.length - 1].nav - data[0].nav) / data[0].nav * 100)
    : 0
  const isUp = navChange > 0

  return (
    <div className="space-y-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h4 className="text-sm font-semibold text-slate-700">
            {fundName} · 近{data.length}日净值走势
          </h4>
          <span className={`text-xs font-medium tabular-nums ${isUp ? 'text-profit-600' : navChange < 0 ? 'text-loss-600' : 'text-slate-400'}`}>
            {isUp ? '+' : ''}{navChange.toFixed(2)}%
          </span>
        </div>
        <Link
          to={`/funds/${fundCode}`}
          className="inline-flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 transition-colors"
        >
          详细分析
          <ExternalLink className="w-3 h-3" />
        </Link>
      </div>

      {/* Mini chart */}
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 10, fill: CHART_COLORS.text }}
            tickLine={false}
            axisLine={{ stroke: CHART_COLORS.grid }}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fontSize: 10, fill: CHART_COLORS.text }}
            tickLine={false}
            axisLine={false}
            domain={['auto', 'auto']}
            tickFormatter={(v) => v.toFixed(2)}
            width={50}
          />
          <Tooltip content={<CustomTooltip />} />
          <Line
            type="monotone"
            dataKey="nav"
            name="净值"
            stroke={isUp ? '#16a34a' : navChange < 0 ? '#dc2626' : CHART_COLORS.primary}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 3, fill: CHART_COLORS.primary }}
          />
        </LineChart>
      </ResponsiveContainer>

      {/* Summary */}
      <div className="flex gap-4 text-xs text-slate-500">
        <span>起始: {formatNav(data[0]?.nav)}</span>
        <span>最新: {formatNav(data[data.length - 1]?.nav)}</span>
        {totalCount > 60 && (
          <span className="text-slate-400">共 {totalCount} 条数据</span>
        )}
      </div>
    </div>
  )
}
