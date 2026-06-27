export const CHART_COLORS = {
  primary: '#059669',
  primaryLight: '#10b981',
  danger: '#ef4444',
  accent1: '#6366f1',
  accent2: '#f59e0b',
  accent3: '#0ea5e9',
  accent4: '#ec4899',
  grid: '#e2e8f0',
  text: '#64748b',
}

export const SMA_PERIODS = [5, 10, 20, 60]

export const SMA_COLORS = {
  5: '#0ea5e9',
  10: '#f59e0b',
  20: '#6366f1',
  60: '#ec4899',
}

export const PREDICTION_MODELS = [
  { value: 'sma', label: '移动平均', desc: '均线趋势' },
  { value: 'ema', label: 'EMA', desc: '指数移动平均，近期权重更高' },
  { value: 'rsi', label: 'RSI信号', desc: '相对强弱指标，买卖信号' },
  { value: 'regression', label: '线性回归', desc: '基于历史数据拟合趋势线' },
  { value: 'exp_smooth', label: '指数平滑', desc: '自动优化趋势+水平预测' },
  { value: 'simulation', label: '蒙特卡洛', desc: '基于历史波动率的收益模拟' },
]

export const LOOKBACK_OPTIONS = [
  { value: 30, label: '近30天' },
  { value: 60, label: '近60天' },
  { value: 90, label: '近90天' },
  { value: 180, label: '近180天' },
  { value: 365, label: '近1年' },
]
