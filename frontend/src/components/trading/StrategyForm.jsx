import { useState } from 'react'
import { X, Loader2 } from 'lucide-react'
import { useHoldings } from '../../hooks/useHoldings'

const STRATEGY_TYPES = [
  { value: 'ma_crossover', label: '均线交叉 (MA Crossover)', desc: '短期均线上穿长期均线买入，下穿卖出' },
  { value: 'take_profit', label: '止盈 (Take Profit)', desc: '收益率达到目标时卖出止盈' },
  { value: 'stop_loss', label: '止损 (Stop Loss)', desc: '亏损超过阈值时卖出止损' },
  { value: 'ai_signal', label: 'AI 信号', desc: '基于AI分析建议自动生成买卖信号' },
]

export default function StrategyForm({ initial, onSave, onClose, loading }) {
  const { data: holdings } = useHoldings()

  const [form, setForm] = useState({
    name: initial?.name || '',
    fund_code: initial?.fund_code || (holdings?.[0]?.fund_code || ''),
    strategy_type: initial?.strategy_type || 'ma_crossover',
    is_active: initial?.is_active !== undefined ? initial.is_active : true,
    cooldown_days: initial?.cooldown_days || 3,
    // MA params
    short_period: initial?.parameters?.short_period || 5,
    long_period: initial?.parameters?.long_period || 20,
    // TP/SL params
    profit_threshold_pct: initial?.parameters?.profit_threshold_pct || 10,
    loss_threshold_pct: initial?.parameters?.loss_threshold_pct || -5,
    // AI params
    min_confidence: initial?.parameters?.min_confidence || 'medium',
  })

  const handleSubmit = (e) => {
    e.preventDefault()

    let parameters = {}
    if (form.strategy_type === 'ma_crossover') {
      parameters = { short_period: form.short_period, long_period: form.long_period }
    } else if (form.strategy_type === 'take_profit') {
      parameters = { profit_threshold_pct: form.profit_threshold_pct }
    } else if (form.strategy_type === 'stop_loss') {
      parameters = { loss_threshold_pct: form.loss_threshold_pct }
    } else if (form.strategy_type === 'ai_signal') {
      parameters = { min_confidence: form.min_confidence }
    }

    onSave({
      name: form.name,
      fund_code: form.fund_code,
      strategy_type: form.strategy_type,
      parameters,
      is_active: form.is_active,
      cooldown_days: form.cooldown_days,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-200">
          <h3 className="text-lg font-semibold text-slate-800">
            {initial ? '编辑策略' : '新建策略'}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">策略名称</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              placeholder="例如: 沪深300金叉策略"
              required
            />
          </div>

          {/* Fund Code */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">基金</label>
            <select
              value={form.fund_code}
              onChange={(e) => setForm((f) => ({ ...f, fund_code: e.target.value }))}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              required
            >
              {holdings?.map((h) => (
                <option key={h.fund_code} value={h.fund_code}>
                  {h.fund_name || h.fund_code} ({h.fund_code})
                </option>
              ))}
              {(!holdings || holdings.length === 0) && (
                <option value="">请先添加持仓</option>
              )}
            </select>
          </div>

          {/* Strategy Type */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">策略类型</label>
            <div className="space-y-2">
              {STRATEGY_TYPES.map((t) => (
                <label
                  key={t.value}
                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    form.strategy_type === t.value
                      ? 'border-emerald-400 bg-emerald-50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="strategy_type"
                    value={t.value}
                    checked={form.strategy_type === t.value}
                    onChange={(e) => setForm((f) => ({ ...f, strategy_type: e.target.value }))}
                    className="mt-0.5"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-700">{t.label}</p>
                    <p className="text-xs text-slate-400">{t.desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Dynamic Parameters */}
          {form.strategy_type === 'ma_crossover' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">短期均线周期</label>
                <input type="number" min={2} max={50} value={form.short_period}
                  onChange={(e) => setForm((f) => ({ ...f, short_period: parseInt(e.target.value) || 5 }))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">长期均线周期</label>
                <input type="number" min={5} max={200} value={form.long_period}
                  onChange={(e) => setForm((f) => ({ ...f, long_period: parseInt(e.target.value) || 20 }))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
            </div>
          )}

          {form.strategy_type === 'take_profit' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">止盈阈值 (%)</label>
              <input type="number" step="0.5" min={1} max={100} value={form.profit_threshold_pct}
                onChange={(e) => setForm((f) => ({ ...f, profit_threshold_pct: parseFloat(e.target.value) || 10 }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
              <p className="text-xs text-slate-400 mt-1">收益率达到此值触发卖出信号</p>
            </div>
          )}

          {form.strategy_type === 'stop_loss' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">止损阈值 (%)</label>
              <input type="number" step="0.5" max={-0.1} value={form.loss_threshold_pct}
                onChange={(e) => setForm((f) => ({ ...f, loss_threshold_pct: parseFloat(e.target.value) || -5 }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
              <p className="text-xs text-slate-400 mt-1">亏损超过此值触发卖出信号（输入负数）</p>
            </div>
          )}

          {form.strategy_type === 'ai_signal' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">最低置信度</label>
              <select value={form.min_confidence}
                onChange={(e) => setForm((f) => ({ ...f, min_confidence: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500">
                <option value="high">高 — 仅采纳高置信度建议</option>
                <option value="medium">中 — 采纳中及以上置信度建议</option>
                <option value="low">低 — 采纳所有建议</option>
              </select>
            </div>
          )}

          {/* Common settings */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">冷却天数</label>
              <input type="number" min={0} max={30} value={form.cooldown_days}
                onChange={(e) => setForm((f) => ({ ...f, cooldown_days: parseInt(e.target.value) || 3 }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.is_active}
                  onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                  className="rounded" />
                <span className="text-sm text-slate-600">启用策略</span>
              </label>
            </div>
          </div>

          {/* Submit */}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors">
              取消
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 px-4 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2">
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {initial ? '保存修改' : '创建策略'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
