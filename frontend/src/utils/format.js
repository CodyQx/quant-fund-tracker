/**
 * Format number as CNY currency.
 */
export function formatCurrency(value, decimals = 2) {
  if (value == null || isNaN(value)) return '--'
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/**
 * Format number as percentage.
 */
export function formatPercent(value, decimals = 2) {
  if (value == null || isNaN(value)) return '--'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(decimals)}%`
}

/**
 * Format a plain number with commas.
 */
export function formatNumber(value, decimals = 2) {
  if (value == null || isNaN(value)) return '--'
  return new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/**
 * Format NAV value (4 decimal places).
 */
export function formatNav(value) {
  if (value == null || isNaN(value)) return '--'
  return value.toFixed(4)
}

/**
 * Format a date string.
 */
export function formatDate(dateStr) {
  if (!dateStr) return '--'
  try {
    const date = new Date(dateStr)
    return new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date)
  } catch {
    return dateStr
  }
}

/**
 * Get P&L color class.
 */
export function pnlColor(value) {
  if (value == null) return 'text-slate-600'
  if (value > 0) return 'text-profit-600'
  if (value < 0) return 'text-loss-600'
  return 'text-slate-600'
}

/**
 * Get P&L background color class.
 */
export function pnlBgColor(value) {
  if (value == null) return 'bg-slate-100'
  if (value > 0) return 'bg-profit-50'
  if (value < 0) return 'bg-loss-50'
  return 'bg-slate-100'
}
