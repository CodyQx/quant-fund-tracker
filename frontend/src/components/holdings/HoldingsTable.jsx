import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, Trash2, ChevronDown, ChevronRight, TrendingUp, TrendingDown } from 'lucide-react'
import Badge from '../common/Badge'
import MiniNAVChart from './MiniNAVChart'
import { formatCurrency, formatPercent, formatNumber, formatDate, pnlColor } from '../../utils/format'

export default function HoldingsTable({ holdings, onEdit, onDelete }) {
  const [expandedRows, setExpandedRows] = useState(new Set())

  if (!holdings?.length) return null

  const toggleRow = (id) => {
    setExpandedRows((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/50">
              <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-2 py-3 w-8"></th>
              <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-3">基金</th>
              <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-3">买入日期</th>
              <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-3">买入净值</th>
              <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-3">金额</th>
              <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-3">份额</th>
              <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-3">现净值</th>
              <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-3">市值</th>
              <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-3">盈亏</th>
              <th className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-3">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {holdings.map((h) => (
              <ExpandableRow
                key={h.id}
                holding={h}
                isExpanded={expandedRows.has(h.id)}
                onToggle={() => toggleRow(h.id)}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden divide-y divide-slate-100">
        {holdings.map((h) => (
          <MobileCard
            key={h.id}
            holding={h}
            isExpanded={expandedRows.has(h.id)}
            onToggle={() => toggleRow(h.id)}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </div>
  )
}

function ExpandableRow({ holding: h, isExpanded, onToggle, onEdit, onDelete }) {
  const trendIcon =
    h.estimate_change_pct > 0 ? (
      <TrendingUp className="w-3 h-3 text-profit-600" />
    ) : h.estimate_change_pct < 0 ? (
      <TrendingDown className="w-3 h-3 text-loss-600" />
    ) : null

  return (
    <>
      <tr className="hover:bg-slate-50/50 transition-colors">
        <td className="px-2 py-4 text-center">
          <button
            onClick={onToggle}
            className="p-1 rounded hover:bg-slate-200 transition-colors"
            title={isExpanded ? '收起图表' : '展开历史走势'}
          >
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-400" />
            )}
          </button>
        </td>
        <td className="px-6 py-4">
          <Link to={`/funds/${h.fund_code}`} className="group flex items-center gap-2">
            <div>
              <p className="text-sm font-medium text-slate-800 group-hover:text-emerald-600 transition-colors">
                {h.fund_name || h.fund_code}
              </p>
              <p className="text-xs text-slate-400">{h.fund_code}</p>
            </div>
            {h.fund_type && <Badge variant="info">{h.fund_type}</Badge>}
          </Link>
        </td>
        <td className="px-6 py-4 text-sm text-slate-600">{formatDate(h.purchase_date)}</td>
        <td className="px-6 py-4 text-sm text-slate-600 text-right tabular-nums">
          {h.purchase_nav?.toFixed(4)}
        </td>
        <td className="px-6 py-4 text-sm text-slate-800 text-right tabular-nums font-medium">
          {formatCurrency(h.amount)}
        </td>
        <td className="px-6 py-4 text-sm text-slate-600 text-right tabular-nums">
          {formatNumber(h.shares, 2)}
        </td>
        <td className="px-6 py-4 text-right">
          <div className="flex flex-col items-end gap-0.5">
            <span className="text-sm text-slate-800 tabular-nums font-medium">
              {h.current_nav?.toFixed(4) || '--'}
            </span>
            {/* Show estimate change indicator when in trading hours */}
            {h.is_trading && h.estimate_change_pct != null && (
              <span
                className={`inline-flex items-center gap-0.5 text-xs tabular-nums ${
                  h.estimate_change_pct > 0
                    ? 'text-profit-600'
                    : h.estimate_change_pct < 0
                    ? 'text-loss-600'
                    : 'text-slate-400'
                }`}
              >
                {trendIcon}
                {formatPercent(h.estimate_change_pct)}
              </span>
            )}
            {/* Show confirmed NAV when using estimate */}
            {h.is_trading && h.confirmed_nav && h.estimate_nav > 0 && (
              <span className="text-xs text-slate-400 tabular-nums">
                昨收 {h.confirmed_nav?.toFixed(4)}
              </span>
            )}
          </div>
        </td>
        <td className="px-6 py-4 text-sm text-slate-800 text-right tabular-nums font-medium">
          {formatCurrency(h.current_value)}
        </td>
        <td className="px-6 py-4 text-right">
          <p className={`text-sm font-semibold tabular-nums ${pnlColor(h.pnl)}`}>
            {formatCurrency(h.pnl)}
          </p>
          <p className={`text-xs tabular-nums ${pnlColor(h.pnl_pct)}`}>
            {formatPercent(h.pnl_pct)}
          </p>
        </td>
        <td className="px-6 py-4">
          <div className="flex items-center justify-center gap-1">
            <button
              onClick={() => onEdit(h)}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              onClick={() => onDelete(h)}
              className="p-1.5 rounded-lg hover:bg-loss-50 text-slate-400 hover:text-loss-500 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </td>
      </tr>

      {/* Expanded chart row */}
      {isExpanded && (
        <tr>
          <td colSpan={10} className="px-6 py-4 bg-slate-50/30 border-t border-slate-100">
            <MiniNAVChart fundCode={h.fund_code} fundName={h.fund_name || h.fund_code} />
          </td>
        </tr>
      )}
    </>
  )
}

function MobileCard({ holding: h, isExpanded, onToggle, onEdit, onDelete }) {
  const trendIcon =
    h.estimate_change_pct > 0 ? (
      <TrendingUp className="w-3 h-3 text-profit-600" />
    ) : h.estimate_change_pct < 0 ? (
      <TrendingDown className="w-3 h-3 text-loss-600" />
    ) : null

  return (
    <div className="space-y-0">
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-1">
            <button
              onClick={onToggle}
              className="p-1 rounded hover:bg-slate-200 transition-colors"
              title={isExpanded ? '收起图表' : '展开历史走势'}
            >
              {isExpanded ? (
                <ChevronDown className="w-4 h-4 text-slate-500" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-400" />
              )}
            </button>
            <Link to={`/funds/${h.fund_code}`} className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-800 truncate">
                {h.fund_name || h.fund_code}
              </p>
              <p className="text-xs text-slate-400">
                {h.fund_code} · {h.fund_type}
              </p>
            </Link>
          </div>
          <div className="flex items-center gap-1 ml-2">
            <button
              onClick={() => onEdit(h)}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              onClick={() => onDelete(h)}
              className="p-1.5 rounded-lg hover:bg-loss-50 text-slate-400"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <span className="text-slate-400">买入:</span>
            <span className="text-slate-700 ml-1">{formatDate(h.purchase_date)}</span>
          </div>
          <div>
            <span className="text-slate-400">净值:</span>
            <span className="text-slate-700 ml-1 tabular-nums">{h.purchase_nav?.toFixed(4)}</span>
          </div>
          <div>
            <span className="text-slate-400">金额:</span>
            <span className="text-slate-700 ml-1 tabular-nums">{formatCurrency(h.amount)}</span>
          </div>
          <div>
            <span className="text-slate-400">份额:</span>
            <span className="text-slate-700 ml-1 tabular-nums">{formatNumber(h.shares, 2)}</span>
          </div>
          <div>
            <span className="text-slate-400">现净值:</span>
            <span className="text-slate-700 ml-1 tabular-nums">
              {h.current_nav?.toFixed(4) || '--'}
              {h.is_trading && h.estimate_change_pct != null && (
                <span
                  className={`inline-flex items-center gap-0.5 ml-1 text-xs ${
                    h.estimate_change_pct > 0
                      ? 'text-profit-600'
                      : h.estimate_change_pct < 0
                      ? 'text-loss-600'
                      : 'text-slate-400'
                  }`}
                >
                  {trendIcon}
                  {formatPercent(h.estimate_change_pct)}
                </span>
              )}
            </span>
          </div>
          <div>
            <span className="text-slate-400">市值:</span>
            <span className="text-slate-700 ml-1 tabular-nums">{formatCurrency(h.current_value)}</span>
          </div>
          <div>
            <span className="text-slate-400">盈亏:</span>
            <span className={`ml-1 tabular-nums font-medium ${pnlColor(h.pnl)}`}>
              {formatCurrency(h.pnl)} ({formatPercent(h.pnl_pct)})
            </span>
          </div>
        </div>
      </div>

      {/* Expanded chart for mobile */}
      {isExpanded && (
        <div className="px-4 pb-4 bg-slate-50/30 border-t border-slate-100">
          <MiniNAVChart fundCode={h.fund_code} fundName={h.fund_name || h.fund_code} />
        </div>
      )}
    </div>
  )
}
