import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Plus, RefreshCw } from 'lucide-react'
import PnLSummaryCards from '../components/dashboard/PnLSummaryCards'
import PortfolioChart from '../components/dashboard/PortfolioChart'
import AllocationDonut from '../components/dashboard/AllocationDonut'
import FundPerformanceTable from '../components/dashboard/FundPerformanceTable'
import PortfolioPredictionCard from '../components/dashboard/PortfolioPredictionCard'
import PortfolioAICard from '../components/dashboard/PortfolioAICard'
import DataFreshnessBadge from '../components/common/DataFreshnessBadge'
import { PageSkeleton } from '../components/common/LoadingSkeleton'
import ErrorAlert from '../components/common/ErrorAlert'
import EmptyState from '../components/common/EmptyState'
import { usePortfolio } from '../hooks/usePortfolio'
import { usePortfolioPrediction } from '../hooks/usePredictions'

export default function DashboardPage() {
  const { data: portfolio, loading, error, refetch } = usePortfolio()
  const { data: portfolioPred, loading: predLoading, fetch: fetchPred } = usePortfolioPrediction()

  // Auto-fetch portfolio prediction when portfolio data is available
  useEffect(() => {
    if (portfolio?.holdings?.length > 0) {
      fetchPred({ project_days: 30, lookback_days: 90 })
    }
  }, [portfolio?.holdings?.length])

  if (loading) return <PageSkeleton />
  if (error) return <ErrorAlert message={error} onRetry={refetch} />

  const hasHoldings = portfolio?.holdings?.length > 0

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">投资看板</h1>
          <div className="flex items-center gap-3 mt-1">
            <DataFreshnessBadge />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={refetch} className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors" title="刷新数据">
            <RefreshCw className="w-4 h-4" />
          </button>
          <Link
            to="/add"
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg
                       text-sm font-medium hover:bg-emerald-700 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            添加持仓
          </Link>
        </div>
      </div>

      {!hasHoldings ? (
        <EmptyState
          title="还没有持仓记录"
          description="添加你的第一笔基金持仓，开始跟踪投资收益"
          actionLabel="添加持仓"
          actionTo="/add"
        />
      ) : (
        <>
          <PnLSummaryCards portfolio={portfolio} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <PortfolioChart holdings={portfolio.holdings} />
            <AllocationDonut holdings={portfolio.holdings} />
          </div>
          <PortfolioPredictionCard data={portfolioPred} loading={predLoading} />
          <div className="mb-6">
            <PortfolioAICard />
          </div>
          <FundPerformanceTable holdings={portfolio.holdings} />
        </>
      )}
    </div>
  )
}
