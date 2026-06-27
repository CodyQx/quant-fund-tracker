import { useApi } from './useApi'

export function usePortfolio() {
  return useApi('/portfolio')
}
