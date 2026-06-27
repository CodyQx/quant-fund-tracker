import { ArrowUp, ArrowDown, Minus } from 'lucide-react'
import Badge from '../common/Badge'
import { formatNav, formatPercent, pnlColor } from '../../utils/format'

export default function FundHeader({ fund }) {
  if (!fund) return null

  const changePct = fund.estimate_change_pct
  const isUp = changePct > 0
  const isDown = changePct < 0
  const TrendIcon = isUp ? ArrowUp : isDown ? ArrowDown : Minus
  const trendColor = isUp ? 'text-profit-600' : isDown ? 'text-loss-600' : 'text-slate-400'

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-xl font-bold text-slate-900 truncate">{fund.name || '未知基金'}</h1>
            {fund.type && <Badge variant="info">{fund.type}</Badge>}
            {fund.is_trading && (
              <Badge variant="profit">交易中</Badge>
            )}
          </div>
          <p className="text-sm text-slate-500">基金代码: {fund.code}</p>
        </div>

        <div className="flex items-center gap-6">
          <div className="text-right">
            <p className="text-xs text-slate-400 mb-0.5">最新净值 ({fund.nav_date || '--'})</p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums">
              {formatNav(fund.current_nav)}
            </p>
          </div>

          {fund.estimate_nav && (
            <div className="text-right">
              <p className="text-xs text-slate-400 mb-0.5">
                实时估值 {fund.estimate_time && `(${fund.estimate_time})`}
              </p>
              <p className="text-2xl font-bold tabular-nums">
                <span className={trendColor}>{formatNav(fund.estimate_nav)}</span>
              </p>
              {changePct != null && (
                <div className={`flex items-center justify-end gap-0.5 mt-0.5 ${trendColor}`}>
                  <TrendIcon className="w-3.5 h-3.5" />
                  <span className="text-sm font-semibold tabular-nums">{formatPercent(changePct)}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
