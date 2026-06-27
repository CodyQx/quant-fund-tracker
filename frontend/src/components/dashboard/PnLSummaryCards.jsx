import { Wallet, TrendingUp, DollarSign, Percent } from 'lucide-react'
import StatCard from './StatCard'
import { formatCurrency, formatPercent } from '../../utils/format'

export default function PnLSummaryCards({ portfolio }) {
  if (!portfolio) return null

  const { total_investment, current_value, total_pnl, total_pnl_pct } = portfolio

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <StatCard
        label="总投资额"
        value={formatCurrency(total_investment)}
        icon={Wallet}
      />
      <StatCard
        label="当前市值"
        value={formatCurrency(current_value)}
        icon={TrendingUp}
      />
      <StatCard
        label="总盈亏"
        value={formatCurrency(total_pnl)}
        subtitle={formatPercent(total_pnl_pct)}
        icon={DollarSign}
        pnlValue={total_pnl}
      />
      <StatCard
        label="收益率"
        value={formatPercent(total_pnl_pct)}
        icon={Percent}
        pnlValue={total_pnl_pct}
      />
    </div>
  )
}
