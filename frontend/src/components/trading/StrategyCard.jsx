import { Settings, TrendingUp, TrendingDown, Bot, Shield, BarChart3 } from 'lucide-react'

const TYPE_CONFIG = {
  ma_crossover: { label: '均线交叉', icon: BarChart3, color: 'text-blue-600 bg-blue-50' },
  take_profit: { label: '止盈', icon: TrendingUp, color: 'text-profit-600 bg-profit-50' },
  stop_loss: { label: '止损', icon: TrendingDown, color: 'text-loss-600 bg-loss-50' },
  ai_signal: { label: 'AI信号', icon: Bot, color: 'text-purple-600 bg-purple-50' },
}

export default function StrategyCard({ strategy, onEdit, onDelete }) {
  const config = TYPE_CONFIG[strategy.strategy_type] || TYPE_CONFIG.ma_crossover
  const Icon = config.icon

  return (
    <div className={`bg-white rounded-xl shadow-sm border border-slate-200 p-5 hover:shadow-md transition-all ${!strategy.is_active ? 'opacity-60' : ''}`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${config.color}`}>
            <Icon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-800">{strategy.name}</h3>
            <p className="text-xs text-slate-400">{strategy.fund_name || strategy.fund_code}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {strategy.is_active ? (
            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-600">运行中</span>
          ) : (
            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-400">已暂停</span>
          )}
        </div>
      </div>

      {/* Type badge & parameters */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${config.color}`}>
          {config.label}
        </span>
        {strategy.strategy_type === 'ma_crossover' && (
          <span className="text-xs text-slate-500">
            MA{strategy.parameters?.short_period || 5} / MA{strategy.parameters?.long_period || 20}
          </span>
        )}
        {strategy.strategy_type === 'take_profit' && (
          <span className="text-xs text-slate-500">
            ≥{strategy.parameters?.profit_threshold_pct || 10}%
          </span>
        )}
        {strategy.strategy_type === 'stop_loss' && (
          <span className="text-xs text-slate-500">
            ≤{strategy.parameters?.loss_threshold_pct || -5}%
          </span>
        )}
        {strategy.strategy_type === 'ai_signal' && (
          <span className="text-xs text-slate-500">
            置信度≥{strategy.parameters?.min_confidence || 'medium'}
          </span>
        )}
      </div>

      {/* Stats */}
      <div className="flex items-center gap-4 text-xs text-slate-400 mb-3">
        <span>已生成 {strategy.signal_count || 0} 个信号</span>
        <span>冷却 {strategy.cooldown_days} 天</span>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
        <button
          onClick={onEdit}
          className="flex-1 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
        >
          编辑
        </button>
        <button
          onClick={onDelete}
          className="px-3 py-1.5 text-xs font-medium text-loss-500 hover:bg-loss-50 rounded-lg transition-colors"
        >
          删除
        </button>
      </div>
    </div>
  )
}
