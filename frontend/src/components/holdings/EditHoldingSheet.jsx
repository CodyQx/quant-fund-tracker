import { useState, useEffect } from 'react'
import { X } from 'lucide-react'

export default function EditHoldingSheet({ holding, open, onClose, onSave, loading }) {
  const [form, setForm] = useState({ purchase_date: '', purchase_nav: '', amount: '', notes: '' })

  useEffect(() => {
    if (holding) {
      setForm({
        purchase_date: holding.purchase_date || '',
        purchase_nav: holding.purchase_nav?.toString() || '',
        amount: holding.amount?.toString() || '',
        notes: holding.notes || '',
      })
    }
  }, [holding])

  if (!open) return null

  const handleSubmit = (e) => {
    e.preventDefault()
    onSave({
      purchase_date: form.purchase_date,
      purchase_nav: parseFloat(form.purchase_nav),
      amount: parseFloat(form.amount),
      notes: form.notes || null,
    })
  }

  const shares = form.amount && form.purchase_nav
    ? (parseFloat(form.amount) / parseFloat(form.purchase_nav)).toFixed(2)
    : '--'

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white w-full max-w-md shadow-xl animate-slide-in">
        <div className="flex items-center justify-between p-6 border-b border-slate-200">
          <h2 className="text-lg font-semibold">编辑持仓</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">买入日期</label>
            <input
              type="date"
              value={form.purchase_date}
              onChange={(e) => setForm((f) => ({ ...f, purchase_date: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2
                         focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">买入净值</label>
            <input
              type="number"
              step="0.0001"
              min="0"
              value={form.purchase_nav}
              onChange={(e) => setForm((f) => ({ ...f, purchase_nav: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2
                         focus:ring-emerald-500 focus:border-emerald-500 outline-none tabular-nums"
              placeholder="例如 1.2340"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">买入金额 (元)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2
                         focus:ring-emerald-500 focus:border-emerald-500 outline-none tabular-nums"
              placeholder="例如 10000"
              required
            />
          </div>
          <div className="bg-slate-50 rounded-lg p-3">
            <span className="text-xs text-slate-500">预计份额: </span>
            <span className="text-sm font-semibold text-slate-800 tabular-nums">{shares} 份</span>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">备注 (可选)</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2
                         focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-none"
              rows={2}
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors">
              取消
            </button>
            <button type="submit" disabled={loading} className="flex-1 px-4 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 transition-colors">
              {loading ? '保存中...' : '保存'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
