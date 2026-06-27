import { formatNumber, formatCurrency, formatPercent, pnlColor } from '../../utils/format'

export default function PurchasePreview({ amount, purchaseNav, currentNav }) {
  if (!amount || !purchaseNav) return null

  const shares = amount / purchaseNav
  const currentValue = currentNav ? shares * currentNav : null
  const instantReturn = currentNav ? ((currentNav - purchaseNav) / purchaseNav * 100) : null

  return (
    <div className="bg-slate-50 rounded-xl p-4 space-y-3">
      <h4 className="text-sm font-medium text-slate-600">购买预览</h4>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <span className="text-slate-400">预计份额</span>
          <p className="text-slate-800 font-semibold tabular-nums">{formatNumber(shares, 2)} 份</p>
        </div>
        <div>
          <span className="text-slate-400">买入金额</span>
          <p className="text-slate-800 font-semibold tabular-nums">{formatCurrency(amount)}</p>
        </div>
        {currentNav && (
          <>
            <div>
              <span className="text-slate-400">当前净值</span>
              <p className="text-slate-800 font-semibold tabular-nums">{currentNav.toFixed(4)}</p>
            </div>
            <div>
              <span className="text-slate-400">即时收益率</span>
              <p className={`font-semibold tabular-nums ${pnlColor(instantReturn)}`}>
                {formatPercent(instantReturn)}
              </p>
            </div>
            <div className="col-span-2">
              <span className="text-slate-400">预计市值</span>
              <p className="text-slate-800 font-semibold tabular-nums">
                {formatCurrency(currentValue)}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
