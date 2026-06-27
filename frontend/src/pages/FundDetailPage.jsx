import { useState, useEffect, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Zap } from 'lucide-react'
import FundHeader from '../components/fund/FundHeader'
import NAVHistoryChart from '../components/fund/NAVHistoryChart'
import PredictionChart from '../components/fund/PredictionChart'
import PredictionControls from '../components/fund/PredictionControls'
import AIAnalysisCard from '../components/fund/AIAnalysisCard'
import { ChartSkeleton } from '../components/common/LoadingSkeleton'
import ErrorAlert from '../components/common/ErrorAlert'
import EmptyState from '../components/common/EmptyState'
import { useFundDetail, useFundHistory } from '../hooks/useFunds'
import { usePrediction } from '../hooks/usePredictions'
import { formatCurrency, formatPercent, formatDate, pnlColor } from '../utils/format'
import { useHoldings } from '../hooks/useHoldings'
import client from '../api/client'

export default function FundDetailPage() {
  const { code } = useParams()
  const { data: fund, loading: fundLoading, error: fundError, refetch: refetchFund } = useFundDetail(code)
  const { data: navData, loading: histLoading, refetch: refetchHist } = useFundHistory(code)
  const { data: predData, loading: predLoading, fetch: fetchPred } = usePrediction(code)
  const { data: holdings } = useHoldings()

  const [model, setModel] = useState('regression')
  const [lookbackDays, setLookbackDays] = useState(90)
  const [projectDays, setProjectDays] = useState(30)
  const [rsiPeriod, setRsiPeriod] = useState(14)
  const [periods, setPeriods] = useState('5,10,20,60')
  const [tab, setTab] = useState('chart')
  const [cachedPred, setCachedPred] = useState(null)
  const [cachedPredTab, setCachedPredTab] = useState('linear_regression')

  // Auto-fetch fund detail and history when code changes
  useEffect(() => {
    if (code) {
      refetchFund()
      refetchHist()
    }
  }, [code])

  // Fetch cached auto-prediction
  useEffect(() => {
    if (code) {
      client.get(`/predictions/cached/${code}`).then(res => {
        setCachedPred(res.data)
      }).catch(() => {})
    }
  }, [code])

  // Auto-run prediction when entering predict tab or changing model
  useEffect(() => {
    if (tab === 'predict' && code) {
      handlePredict()
    }
  }, [tab, model, lookbackDays, projectDays, rsiPeriod, periods, code])

  const handlePredict = useCallback(() => {
    let params = {}
    if (model === 'sma' || model === 'ema') {
      params = { periods }
    } else if (model === 'rsi') {
      params = { rsi_period: rsiPeriod }
    } else {
      params = { lookback_days: lookbackDays, project_days: projectDays }
    }
    fetchPred(model, params)
  }, [model, lookbackDays, projectDays, rsiPeriod, periods, fetchPred])

  // Check if user holds this fund
  const myHolding = holdings?.find((h) => h.fund_code === code)

  if (fundLoading) {
    return (
      <div className="space-y-6">
        <div className="skeleton h-32 w-full rounded-xl" />
        <ChartSkeleton />
      </div>
    )
  }

  if (fundError) {
    return <ErrorAlert message={fundError} onRetry={refetchFund} />
  }

  if (!fund && !fundLoading) {
    return (
      <EmptyState
        title="基金不存在"
        description={`未找到基金代码 ${code}`}
        actionLabel="搜索基金"
        actionTo="/funds/search"
      />
    )
  }

  const tabs = [
    { key: 'chart', label: '历史净值' },
    { key: 'predict', label: '趋势预测' },
    { key: 'ai', label: 'AI分析' },
    { key: 'holding', label: '我的持仓' },
  ]

  return (
    <div className="space-y-6">
      {/* Back navigation */}
      <Link to="/funds/search" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 transition-colors">
        <ArrowLeft className="w-4 h-4" />
        返回搜索
      </Link>

      <FundHeader fund={fund} />

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-6 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${
              tab === t.key
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'chart' && (
        <NAVHistoryChart
          navData={navData}
          loading={histLoading}
        />
      )}

      {tab === 'predict' && (
        <div>
          {/* Auto-prediction banner */}
          {cachedPred?.cached && (
            <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-xl border border-indigo-200 p-4 mb-4">
              <div className="flex items-center gap-2 mb-3">
                <Zap className="w-4 h-4 text-indigo-600" />
                <span className="text-sm font-semibold text-indigo-700">自动预测</span>
                <span className="text-xs text-indigo-400">
                  （缓存于 {cachedPred.cached_at?.slice(0, 16)?.replace('T', ' ')}）
                </span>
              </div>

              {/* Model selector for cached predictions */}
              <div className="flex gap-2 mb-3">
                {Object.keys(cachedPred.models).filter(k => cachedPred.models[k]).map(key => (
                  <button
                    key={key}
                    onClick={() => setCachedPredTab(key)}
                    className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors ${
                      cachedPredTab === key
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white text-slate-600 hover:bg-indigo-100'
                    }`}
                  >
                    {key === 'linear_regression' ? '线性回归' : key === 'exp_smooth' ? '指数平滑' : '蒙特卡洛'}
                  </button>
                ))}
              </div>

              {/* Cached prediction chart */}
              <PredictionChart
                data={{ ...cachedPred.models[cachedPredTab], model: cachedPredTab, fund_code: code }}
                loading={false}
              />
            </div>
          )}

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 mb-4">
            <PredictionControls
              model={model}
              setModel={setModel}
              lookbackDays={lookbackDays}
              setLookbackDays={setLookbackDays}
              projectDays={projectDays}
              setProjectDays={setProjectDays}
              rsiPeriod={rsiPeriod}
              setRsiPeriod={setRsiPeriod}
              periods={periods}
              setPeriods={setPeriods}
              onRun={handlePredict}
              loading={predLoading}
            />
          </div>
          <PredictionChart data={predData} loading={predLoading} />
          <p className="text-xs text-slate-400 text-center mt-4">
            预测结果仅供参考，不构成投资建议
          </p>
        </div>
      )}

      {tab === 'ai' && (
        <AIAnalysisCard fundCode={code} fundName={fund?.name} />
      )}

      {tab === 'holding' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          {myHolding ? (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-slate-800">我的持仓</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-slate-50 rounded-lg p-3">
                  <p className="text-xs text-slate-400 mb-1">买入日期</p>
                  <p className="text-sm font-medium text-slate-800">{formatDate(myHolding.purchase_date)}</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-3">
                  <p className="text-xs text-slate-400 mb-1">买入净值</p>
                  <p className="text-sm font-medium text-slate-800 tabular-nums">{myHolding.purchase_nav?.toFixed(4)}</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-3">
                  <p className="text-xs text-slate-400 mb-1">持有份额</p>
                  <p className="text-sm font-medium text-slate-800 tabular-nums">{myHolding.shares?.toFixed(2)} 份</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-3">
                  <p className="text-xs text-slate-400 mb-1">投入金额</p>
                  <p className="text-sm font-medium text-slate-800 tabular-nums">{formatCurrency(myHolding.amount)}</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-3">
                  <p className="text-xs text-slate-400 mb-1">当前市值</p>
                  <p className="text-sm font-medium text-slate-800 tabular-nums">{formatCurrency(myHolding.current_value)}</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-3">
                  <p className="text-xs text-slate-400 mb-1">盈亏金额</p>
                  <p className={`text-sm font-semibold tabular-nums ${pnlColor(myHolding.pnl)}`}>
                    {formatCurrency(myHolding.pnl)}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-lg p-3">
                  <p className="text-xs text-slate-400 mb-1">收益率</p>
                  <p className={`text-sm font-semibold tabular-nums ${pnlColor(myHolding.pnl_pct)}`}>
                    {formatPercent(myHolding.pnl_pct)}
                  </p>
                </div>
              </div>
              {myHolding.notes && (
                <div className="bg-slate-50 rounded-lg p-3">
                  <p className="text-xs text-slate-400 mb-1">备注</p>
                  <p className="text-sm text-slate-700">{myHolding.notes}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-sm text-slate-500 mb-4">你还没有持有该基金</p>
              <Link
                to="/add"
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg
                           text-sm font-medium hover:bg-emerald-700 transition-colors"
              >
                添加持仓
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
