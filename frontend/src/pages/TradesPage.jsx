import { useState } from 'react'
import { BarChart3, TrendingUp, TrendingDown, Loader2, RefreshCw, FileText } from 'lucide-react'
import PageHeader from '../components/common/PageHeader'
import EmptyState from '../components/common/EmptyState'
import ErrorAlert from '../components/common/ErrorAlert'
import { useTrades, useTradeStats, useRecalculatePnl } from '../hooks/useTrading'
import { formatCurrency, formatPercent, pnlColor } from '../utils/format'
import toast from 'react-hot-toast'

export default function TradesPage() {
  const [filters, setFilters] = useState({})
  const { data, loading, error, refetch } = useTrades(filters)
  const { data: stats } = useTradeStats()
  const { mutate: recalcPnl } = useRecalculatePnl()

  const trades = data?.trades || []
  const tradeStats = stats?.data

  const handleRecalc = async () => {
    const result = await recalcPnl({}, '/trades/simulated/recalculate-pnl')
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success(`更新了 ${result.data?.updated || 0} 条记录`)
      refetch()
    }
  }

  return (
    <div className="max-w-5xl mx-auto">
      <PageHeader
        title="交易记录"
        subtitle="已执行的模拟和真实交易历史"
      />

      {/* Stats Bar */}
      {tradeStats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <div className="bg-white rounded-lg border border-slate-200 px-4 py-3 text-center">
            <p className="text-2xl font-bold text-slate-800">{tradeStats.total_trades}</p>
            <p className="text-xs text-slate-400">总交易</p>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 px-4 py-3 text-center">
            <p className={`text-2xl font-bold ${tradeStats.total_pnl >= 0 ? 'text-profit-600' : 'text-loss-600'}`}>
              {tradeStats.total_pnl >= 0 ? '+' : ''}{tradeStats.total_pnl?.toFixed(2)}
            </p>
            <p className="text-xs text-slate-400">总盈亏 (元)</p>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 px-4 py-3 text-center">
            <p className="text-2xl font-bold text-slate-800">{tradeStats.win_rate}%</p>
            <p className="text-xs text-slate-400">
              胜率 ({tradeStats.win_count}胜/{tradeStats.loss_count}负)
            </p>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 px-4 py-3 text-center">
            <p className="text-2xl font-bold text-slate-800">
              {tradeStats.simulated_trades}/{tradeStats.real_trades}
            </p>
            <p className="text-xs text-slate-400">模拟/真实</p>
          </div>
        </div>
      )}

      {/* Filter & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div className="flex gap-2 flex-wrap">
          <select
            value={filters.trade_type || ''}
            onChange={(e) => setFilters((f) => ({ ...f, trade_type: e.target.value || undefined }))}
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-600"
          >
            <option value="">全部类型</option>
            <option value="buy">买入</option>
            <option value="sell">卖出</option>
          </select>
          <select
            value={filters.is_simulated === undefined ? '' : filters.is_simulated.toString()}
            onChange={(e) => {
              const val = e.target.value
              setFilters((f) => ({ ...f, is_simulated: val === '' ? undefined : val === 'true' }))
            }}
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-600"
          >
            <option value="">全部模式</option>
            <option value="true">模拟交易</option>
            <option value="false">真实交易</option>
          </select>
        </div>
        <button
          onClick={handleRecalc}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          刷新模拟盈亏
        </button>
      </div>

      {/* Content */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
        </div>
      )}

      {error && <ErrorAlert message={error} onRetry={refetch} />}

      {!loading && !error && trades.length === 0 && (
        <EmptyState
          icon={FileText}
          title="暂无交易记录"
          description="执行信号后会在这里显示交易记录"
        />
      )}

      {!loading && trades.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50">
                <th className="text-left text-xs font-semibold text-slate-500 px-4 py-3">基金</th>
                <th className="text-left text-xs font-semibold text-slate-500 px-4 py-3">类型</th>
                <th className="text-right text-xs font-semibold text-slate-500 px-4 py-3">价格</th>
                <th className="text-right text-xs font-semibold text-slate-500 px-4 py-3">份额</th>
                <th className="text-right text-xs font-semibold text-slate-500 px-4 py-3">金额</th>
                <th className="text-right text-xs font-semibold text-slate-500 px-4 py-3">盈亏</th>
                <th className="text-center text-xs font-semibold text-slate-500 px-4 py-3">模式</th>
                <th className="text-right text-xs font-semibold text-slate-500 px-4 py-3">时间</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {trades.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/50">
                  <td className="px-4 py-3">
                    <p className="text-sm font-medium text-slate-800">{t.fund_name || t.fund_code}</p>
                    <p className="text-xs text-slate-400">{t.fund_code}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                      t.trade_type === 'buy' ? 'bg-profit-50 text-profit-600' : 'bg-loss-50 text-loss-600'
                    }`}>
                      {t.trade_type === 'buy' ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      {t.trade_type === 'buy' ? '买入' : '卖出'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-600 text-right tabular-nums">{t.price?.toFixed(4)}</td>
                  <td className="px-4 py-3 text-sm text-slate-600 text-right tabular-nums">{t.shares?.toFixed(2)}</td>
                  <td className="px-4 py-3 text-sm text-slate-800 text-right tabular-nums font-medium">{formatCurrency(t.amount)}</td>
                  <td className="px-4 py-3 text-right">
                    {t.pnl != null && (
                      <>
                        <p className={`text-sm font-semibold tabular-nums ${pnlColor(t.pnl)}`}>
                          {t.pnl > 0 ? '+' : ''}{formatCurrency(t.pnl)}
                        </p>
                        <p className={`text-xs tabular-nums ${pnlColor(t.pnl_pct)}`}>
                          {formatPercent(t.pnl_pct)}
                        </p>
                      </>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                      t.is_simulated ? 'bg-sky-50 text-sky-600' : 'bg-emerald-50 text-emerald-600'
                    }`}>
                      {t.is_simulated ? '模拟' : '真实'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400 text-right whitespace-nowrap">
                    {t.executed_at?.slice(0, 16)?.replace('T', ' ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
