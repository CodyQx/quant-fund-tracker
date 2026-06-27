import { useState, useCallback, useEffect } from 'react'
import client from '../api/client'

export function useSearchFunds() {
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)

  const search = useCallback(async (keyword) => {
    if (!keyword || keyword.length < 2) {
      setResults([])
      return
    }
    setLoading(true)
    try {
      const res = await client.get('/funds/search', { params: { keyword } })
      setResults(res.data.results || [])
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }, [])

  return { results, loading, search }
}

export function useFundDetail(code) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(!!code)
  const [error, setError] = useState(null)

  const fetch = useCallback(async () => {
    if (!code) return
    setLoading(true)
    setError(null)
    try {
      const res = await client.get(`/funds/${code}`)
      setData(res.data)
    } catch (err) {
      setError(err.response?.data?.detail || '获取基金详情失败')
    } finally {
      setLoading(false)
    }
  }, [code])

  // Auto-fetch on mount and when code changes
  useEffect(() => {
    if (code) fetch()
  }, [code, fetch])

  return { data, loading, error, refetch: fetch }
}

export function useFundHistory(code, params = {}) {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)

  const fetch = useCallback(async () => {
    if (!code) return
    setLoading(true)
    try {
      const res = await client.get(`/funds/${code}/history`, { params })
      setData(res.data.data || [])
    } catch {
      setData([])
    } finally {
      setLoading(false)
    }
  }, [code, JSON.stringify(params)])

  return { data, loading, refetch: fetch }
}
