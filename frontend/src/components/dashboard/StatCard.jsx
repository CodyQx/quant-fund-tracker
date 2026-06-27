import { TrendingUp, TrendingDown } from 'lucide-react'
import { pnlColor } from '../../utils/format'

export default function StatCard({ label, value, subtitle, icon: Icon, pnlValue }) {
  const colorClass = pnlValue != null ? pnlColor(pnlValue) : 'text-slate-900'

  return (
    <div className="stat-card group cursor-default">
      <div className="flex items-start justify-between mb-3">
        <span className="text-sm font-medium text-slate-500">{label}</span>
        {Icon && (
          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center
                          group-hover:bg-slate-200 transition-colors">
            <Icon className="w-4 h-4 text-slate-500" />
          </div>
        )}
      </div>
      <p className={`text-2xl font-bold tabular-nums ${colorClass}`}>
        {value}
      </p>
      {subtitle && (
        <div className="flex items-center gap-1 mt-2">
          {pnlValue != null && (
            pnlValue >= 0
              ? <TrendingUp className="w-3.5 h-3.5 text-profit-500" />
              : <TrendingDown className="w-3.5 h-3.5 text-loss-500" />
          )}
          <span className={`text-xs font-medium tabular-nums ${pnlValue != null ? pnlColor(pnlValue) : 'text-slate-400'}`}>
            {subtitle}
          </span>
        </div>
      )}
    </div>
  )
}
