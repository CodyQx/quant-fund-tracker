import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import FundPicker from './FundPicker'
import PurchasePreview from './PurchasePreview'
import { useCreateHolding } from '../../hooks/useHoldings'
import { useFundDetail } from '../../hooks/useFunds'

export default function AddHoldingForm() {
  const navigate = useNavigate()
  const { mutate, loading } = useCreateHolding()
  const [fund, setFund] = useState(null)
  const [form, setForm] = useState({
    purchase_date: new Date().toISOString().split('T')[0],
    purchase_nav: '',
    amount: '',
    notes: '',
  })

  const { data: fundDetail, refetch } = useFundDetail(fund?.code)

  useEffect(() => {
    if (fund?.code) refetch()
  }, [fund?.code])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!fund) {
      toast.error('请选择基金')
      return
    }

    const result = await mutate({
      fund_code: fund.code,
      purchase_date: form.purchase_date,
      purchase_nav: parseFloat(form.purchase_nav),
      amount: parseFloat(form.amount),
      notes: form.notes || null,
    })

    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success('持仓添加成功！')
      navigate('/holdings')
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5">
      <FundPicker value={fund} onChange={setFund} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">买入日期</label>
          <input
            type="date"
            value={form.purchase_date}
            onChange={(e) => setForm((f) => ({ ...f, purchase_date: e.target.value }))}
            max={new Date().toISOString().split('T')[0]}
            className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2
                       focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">买入净值</label>
          <input
            type="number"
            step="0.0001"
            min="0.0001"
            value={form.purchase_nav}
            onChange={(e) => setForm((f) => ({ ...f, purchase_nav: e.target.value }))}
            className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2
                       focus:ring-emerald-500 focus:border-emerald-500 outline-none tabular-nums"
            placeholder="例如 1.2340"
            required
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">买入金额 (元)</label>
        <input
          type="number"
          step="0.01"
          min="0.01"
          value={form.amount}
          onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
          className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2
                     focus:ring-emerald-500 focus:border-emerald-500 outline-none tabular-nums"
          placeholder="例如 10000.00"
          required
        />
      </div>

      <PurchasePreview
        amount={parseFloat(form.amount) || 0}
        purchaseNav={parseFloat(form.purchase_nav) || 0}
        currentNav={fundDetail?.current_nav}
      />

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">备注 (可选)</label>
        <textarea
          value={form.notes}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2
                     focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-none"
          rows={2}
          placeholder="添加备注信息..."
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full py-3 bg-emerald-600 text-white rounded-lg text-sm font-semibold
                   hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-sm"
      >
        {loading ? '添加中...' : '确认添加持仓'}
      </button>
    </form>
  )
}
