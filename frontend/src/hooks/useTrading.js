import { useApi, useMutation } from './useApi'

// --- Strategies ---
export function useStrategies(params = {}) {
  const qs = new URLSearchParams(params).toString()
  return useApi(qs ? `/strategies?${qs}` : '/strategies')
}

export function useCreateStrategy() {
  return useMutation('post', '/strategies')
}

export function useUpdateStrategy() {
  return useMutation('put', '/strategies')
}

export function useDeleteStrategy() {
  return useMutation('delete', '/strategies')
}

// --- Signals ---
export function useSignals(params = {}) {
  const qs = new URLSearchParams(params).toString()
  return useApi(qs ? `/signals?${qs}` : '/signals')
}

export function usePendingSignals() {
  return useApi('/signals/pending')
}

export function useGenerateSignals() {
  return useMutation('post', '/signals/generate')
}

export function useExecuteSignal() {
  return useMutation('post', '/signals')
}

export function useIgnoreSignal() {
  return useMutation('post', '/signals')
}

export function useSignalStats() {
  return useApi('/signals/stats')
}

// --- Trades ---
export function useTrades(params = {}) {
  const qs = new URLSearchParams(params).toString()
  return useApi(qs ? `/trades?${qs}` : '/trades')
}

export function useTradeStats() {
  return useApi('/trades/stats')
}

export function useRecalculatePnl() {
  return useMutation('post', '/trades/simulated/recalculate-pnl')
}
