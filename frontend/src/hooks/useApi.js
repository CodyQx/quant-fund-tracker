import { useState, useEffect, useCallback } from 'react'
import client from '../api/client'

export function useApi(url, options = {}) {
  const { immediate = true } = options
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(immediate)
  const [error, setError] = useState(null)

  const fetch = useCallback(async (overrideUrl) => {
    setLoading(true)
    setError(null)
    try {
      // Only use overrideUrl if it's actually a string — guards against
      // React event objects being passed when refetch is used as onClick handler
      const targetUrl = typeof overrideUrl === 'string' ? overrideUrl : url
      const res = await client.get(targetUrl)
      setData(res.data)
      return res.data
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || '请求失败'
      setError(msg)
      return null
    } finally {
      setLoading(false)
    }
  }, [url])

  useEffect(() => {
    if (immediate) {
      fetch()
    }
  }, [fetch, immediate])

  return { data, loading, error, refetch: fetch }
}

export function useMutation(method, url) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const mutate = useCallback(async (body, paramId) => {
    setLoading(true)
    setError(null)
    try {
      const targetUrl = paramId ? `${url}/${paramId}` : url
      const res = await client({ method, url: targetUrl, data: body })
      return { data: res.data, status: res.status }
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || '操作失败'
      setError(msg)
      return { error: msg }
    } finally {
      setLoading(false)
    }
  }, [method, url])

  return { mutate, loading, error }
}
