/**
 * Browser Notification API helpers for trade signal alerts.
 */

export function requestNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission()
  }
}

export function showTradeSignalNotification(signal) {
  if ('Notification' in window && Notification.permission === 'granted') {
    const title = signal.signal_type === 'buy' ? '📈 买入信号' : '📉 卖出信号'
    const body = `${signal.fund_name || signal.fund_code} — ${signal.reason || '策略触发'}`
    try {
      new Notification(title, {
        body,
        icon: '/favicon.ico',
        tag: `signal-${signal.id}`,
        requireInteraction: false,
      })
    } catch {
      // Silently ignore notification errors
    }
  }
}

/**
 * Poll for new pending signals and show notifications.
 * Returns a cleanup function to stop polling.
 */
export function pollSignalsForNotifications(intervalMs = 60000) {
  let lastSignalIds = new Set()

  const check = async () => {
    try {
      const res = await fetch('/api/signals/pending')
      const data = await res.json()
      const signals = data.signals || []

      for (const signal of signals) {
        if (!lastSignalIds.has(signal.id)) {
          showTradeSignalNotification(signal)
          lastSignalIds.add(signal.id)
        }
      }

      // Clean up old IDs
      const currentIds = new Set(signals.map((s) => s.id))
      lastSignalIds = currentIds
    } catch {
      // Silently ignore polling errors
    }
  }

  const interval = setInterval(check, intervalMs)
  // Immediate first check
  check()

  return () => clearInterval(interval)
}
