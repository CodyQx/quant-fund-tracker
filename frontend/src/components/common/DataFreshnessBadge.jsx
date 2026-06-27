import { useState, useCallback, useEffect } from 'react'
import { RefreshCw, CheckCircle2, Clock, AlertCircle } from 'lucide-react'
import client from '../../api/client'

/**
 * Data freshness indicator badge.
 * Green = updated today, Yellow = yesterday, Red = >2 days stale.
 * Click to manually trigger a full data refresh.
 */
export default function DataFreshnessBadge() {
  const [freshness, setFreshness] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  const fetchFreshness = useCallback(async () => {
    try {
      const res = await client.get('/portfolio/data-freshness')
      setFreshness(res.data)
    } catch {
      // Silently fail — badge is non-critical
    }
  }, [])

  useEffect(() => {
    fetchFreshness()
  }, [fetchFreshness])

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      // Trigger key tasks sequentially
      await client.post('/scheduler/trigger/refresh_all_nav')
      await client.post('/scheduler/trigger/snapshot_portfolio')
      await client.post('/scheduler/trigger/run_predictions')
      // Re-check freshness
      await fetchFreshness()
    } catch {
      // Ignore errors
    } finally {
      setRefreshing(false)
    }
  }

  if (!freshness) return null

  const { is_fresh, last_snapshot_date, last_nav_update } = freshness

  // Determine staleness
  let status = 'fresh'
  if (!last_snapshot_date) {
    status = 'none'
  } else {
    const today = new Date().toISOString().slice(0, 10)
    const snapDate = last_snapshot_date.slice(0, 10)
    if (snapDate === today) {
      status = 'fresh'
    } else {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
      status = snapDate === yesterday ? 'stale' : 'old'
    }
  }

  const config = {
    fresh: {
      icon: CheckCircle2,
      bg: 'bg-emerald-50',
      border: 'border-emerald-200',
      text: 'text-emerald-700',
      label: `数据已更新（${last_snapshot_date?.slice(5) || '--'}）`,
    },
    stale: {
      icon: Clock,
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      text: 'text-amber-700',
      label: `数据更新于 ${last_snapshot_date?.slice(5) || '--'}（昨日）`,
    },
    old: {
      icon: AlertCircle,
      bg: 'bg-red-50',
      border: 'border-red-200',
      text: 'text-red-700',
      label: `数据已过期（${last_snapshot_date?.slice(0, 10) || '未知'}），点击刷新`,
    },
    none: {
      icon: AlertCircle,
      bg: 'bg-slate-50',
      border: 'border-slate-200',
      text: 'text-slate-500',
      label: '暂无快照数据',
    },
  }

  const { icon: Icon, bg, border, text, label } = config[status]

  return (
    <button
      onClick={handleRefresh}
      disabled={refreshing}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                  border ${bg} ${border} ${text} transition-all hover:shadow-sm disabled:opacity-60`}
      title="点击手动刷新所有数据"
    >
      {refreshing ? (
        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
      ) : (
        <Icon className="w-3.5 h-3.5" />
      )}
      {label}
    </button>
  )
}
