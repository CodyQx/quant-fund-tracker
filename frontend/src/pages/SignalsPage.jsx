import { useState, useEffect } from 'react'
import { Zap, TrendingUp, TrendingDown, Check, X, RefreshCw, Loader2, Bell } from 'lucide-react'
import PageHeader from '../components/common/PageHeader'
import EmptyState from '../components/common/EmptyState'
import ErrorAlert from '../components/common/ErrorAlert'
import { useSignals, useGenerateSignals, useExecuteSignal, useIgnoreSignal, useSignalStats } from '../hooks/useTrading'
import { requestNotificationPermission } from '../utils/notifications'
import { formatPercent } from '../utils/format'
import toast from 'react-hot-toast'

const STATUS_TABS = [
  { key: '', label: '全部' },
  { key: 'pending', label: '待处理' },
  { key: 'executed', label: '已执行' },
  { key: 'ignored', label: '已忽略' },
  { key: 'expired', label: '已过期' },
]

export default function SignalsPage() {
  const [statusFilter, setStatusFilter] = useState('')
  const { data, loading, error, refetch } = useSignals(statusFilter ? { status: statusFilter } : {})
  const { mutate: generateSignals, loading: generating } = useGenerateSignals()
  const { mutate: executeSignal, loading: executingId } = useExecuteSignal()
  const { mutate: ignoreSignal, loading: ignoringId } = useIgnoreSignal()
  const { data: stats } = useSignalStats()

  const signals = data?.signals || []

  // Request browser notification permission on mount
  useEffect(() => {
    requestNotificationPermission()
  }, [])

  const handleGenerate = async () => {
    const result = await generateSignals({}, '/signals/generate')
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success(`生成了 ${result.data?.count || 0} 个新信号`)
      refetch()
    }
  }

  const handleExecute = async (signal, simulated = true) => {
    const result = await executeSignal(
      { is_simulated: simulated },
      `/signals/${signal.id}/execute`
    )
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success(`${simulated ? '模拟' : '真实'}交易已执行`)
      refetch()
    }
  }

  const handleIgnore = async (signal) => {
    const result = await ignoreSignal({}, `/signals/${signal.id}/ignore`)
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success('信号已忽略')
      refetch()
    }
  }

  return (
    <div className="max-w-5xl mx-auto">
      <PageHeader
        title="交易信号"
        subtitle="策略自动生成的买卖信号"
      />

      {/* Stats Bar */}
      {stats?.data && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <div className="bg-white rounded-lg border border-slate-200 px-4 py-3 text-center">
            <p className="text-2xl font-bold text-slate-800">{stats.data.total_signals}</p>
            <p className="text-xs text-slate-400">总信号</p>
          </div>
          <div className="bg-amber-50 rounded-lg border border-amber-200 px-4 py-3 text-center">
            <p className="text-2xl font-bold text-amber-600">{stats.data.pending}</p>
            <p className="text-xs text-amber-500">待处理</p>
          </div>
          <div className="bg-emerald-50 rounded-lg border border-emerald-200 px-4 py-3 text-center">
            <p className="text-2xl font-bold text-emerald-600">{stats.data.executed}</p>
            <p className="text-xs text-emerald-500">已执行</p>
          </div>
          <div className="bg-slate-50 rounded-lg border border-slate-200 px-4 py-3 text-center">
            <p className="text-2xl font-bold text-slate-600">{stats.data.ignored + stats.data.expired}</p>
            <p className="text-xs text-slate-400">已忽略/过期</p>
          </div>
        </div>
      )}

      {/* Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div className="flex gap-2 flex-wrap">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                statusFilter === tab.key
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
          立即生成信号
        </button>
      </div>

      {/* Content */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
        </div>
      )}

      {error && <ErrorAlert message={error} onRetry={refetch} />}

      {!loading && !error && signals.length === 0 && (
        <EmptyState
          icon={Bell}
          title="暂无信号"
          description={statusFilter ? `没有${STATUS_TABS.find(t=>t.key===statusFilter)?.label}信号` : '创建策略后系统会自动生成交易信号'}
          actionLabel="生成信号"
          onAction={handleGenerate}
        />
      )}

      {!loading && signals.length > 0 && (
        <div className="space-y-3">
          {signals.map((sig) => (
            <SignalCard
              key={sig.id}
              signal={sig}
              onExecute={(sim) => handleExecute(sig, sim)}
              onIgnore={() => handleIgnore(sig)}
              executing={executingId}
              ignoring={ignoringId}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function SignalCard({ signal, onExecute, onIgnore, executing, ignoring }) {
  const isBuy = signal.signal_type === 'buy'
  const isPending = signal.status === 'pending'

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 hover:shadow-md transition-all">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
            isBuy ? 'bg-profit-50 text-profit-600' : 'bg-loss-50 text-loss-600'
          }`}>
            {isBuy ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-sm font-semibold text-slate-800">
                {signal.fund_name || signal.fund_code}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                isBuy ? 'bg-profit-50 text-profit-600' : 'bg-loss-50 text-loss-600'
              }`}>
                {isBuy ? '买入' : '卖出'}
              </span>
              {signal.strategy_name && (
                <span className="text-xs text-slate-400">{signal.strategy_name}</span>
              )}
              {signal.confidence && (
                <span className={`px-1.5 py-0.5 rounded text-xs ${
                  signal.confidence === 'high' ? 'bg-emerald-50 text-emerald-600' :
                  signal.confidence === 'medium' ? 'bg-amber-50 text-amber-600' :
                  'bg-slate-50 text-slate-500'
                }`}>
                  {signal.confidence === 'high' ? '高' : signal.confidence === 'medium' ? '中' : '低'}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-600 mb-1">{signal.reason}</p>
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span>价格: {signal.signal_price?.toFixed(4)}</span>
              <span>{signal.created_at?.slice(0, 16)?.replace('T', ' ')}</span>
              {signal.status !== 'pending' && (
                <span className={`px-1.5 py-0.5 rounded text-xs ${
                  signal.status === 'executed' ? 'bg-emerald-50 text-emerald-600' :
                  signal.status === 'ignored' ? 'bg-slate-100 text-slate-500' :
                  'bg-slate-100 text-slate-400'
                }`}>
                  {signal.status === 'executed' ? '已执行' : signal.status === 'ignored' ? '已忽略' : '已过期'}
                </span>
              )}
            </div>
          </div>
        </div>

        {isPending && (
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => onExecute(false)}
              disabled={!!executing}
              className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              真实交易
            </button>
            <button
              onClick={() => onExecute(true)}
              disabled={!!executing}
              className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              模拟交易
            </button>
            <button
              onClick={onIgnore}
              disabled={!!ignoring}
              className="px-2.5 py-1.5 border border-slate-200 text-slate-500 rounded-lg text-xs hover:bg-slate-50 disabled:opacity-50 transition-colors"
            >
              忽略
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
