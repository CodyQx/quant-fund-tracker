import { useState, useCallback } from 'react'
import client from '../api/client'

export function usePrediction(code) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetch = useCallback(async (model, params = {}) => {
    if (!code) return
    setLoading(true)
    setError(null)
    try {
      const res = await client.get(`/funds/${code}/prediction`, {
        params: { model, ...params },
      })
      setData(res.data)
      return res.data
    } catch (err) {
      setError(err.response?.data?.detail || '预测计算失败')
      return null
    } finally {
      setLoading(false)
    }
  }, [code])

  return { data, loading, error, fetch }
}

export function usePortfolioPrediction() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fetch = useCallback(async (params = {}) => {
    setLoading(true)
    setError(null)
    try {
      const res = await client.get('/portfolio/prediction', { params })
      setData(res.data)
      return res.data
    } catch (err) {
      setError(err.response?.data?.detail || '投资组合预测失败')
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  return { data, loading, error, fetch }
}
