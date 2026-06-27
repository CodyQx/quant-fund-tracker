import { Link } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import Badge from '../common/Badge'
import { formatCurrency, formatPercent, pnlColor, pnlBgColor } from '../../utils/format'

export default function FundPerformanceTable({ holdings }) {
  if (!holdings?.length) return null

  const sorted = [...holdings].sort((a, b) => (b.pnl_pct || 0) - (a.pnl_pct || 0))

  return (
    <div className="stat-card">
      <h3 className="text-sm font-semibold text-slate-700 mb-4">持仓表现</h3>
      <div className="space-y-2">
        {sorted.map((h) => (
          <Link
            key={h.id}
            to={`/funds/${h.fund_code}`}
            className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-50
                       transition-colors group"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-800 truncate">
                  {h.fund_name || h.fund_code}
                </span>
                {h.fund_type && <Badge variant="info">{h.fund_type}</Badge>}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                持有份额 {h.shares?.toFixed(2)} 份
              </p>
            </div>
            <div className="flex items-center gap-4 ml-4">
              <div className="text-right">
                <p className="text-sm font-semibold tabular-nums">
                  {formatCurrency(h.current_value)}
                </p>
                <p className={`text-xs font-medium tabular-nums ${pnlColor(h.pnl_pct)}`}>
                  {formatPercent(h.pnl_pct)}
                </p>
                {h.is_trading && h.estimate_change_pct != null && (
                  <p className={`text-xs tabular-nums mt-0.5 ${
                    h.estimate_change_pct > 0 ? 'text-profit-600' : h.estimate_change_pct < 0 ? 'text-loss-600' : 'text-slate-400'
                  }`}>
                    实时 {h.estimate_change_pct > 0 ? '+' : ''}{h.estimate_change_pct.toFixed(2)}%
                  </p>
                )}
              </div>
              <ExternalLink className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-colors flex-shrink-0" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
