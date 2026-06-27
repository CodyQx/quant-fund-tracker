import { useApi, useMutation } from './useApi'

export function useHoldings() {
  return useApi('/holdings')
}

export function useCreateHolding() {
  return useMutation('post', '/holdings')
}

export function useUpdateHolding() {
  return useMutation('put', '/holdings')
}

export function useDeleteHolding() {
  return useMutation('delete', '/holdings')
}
