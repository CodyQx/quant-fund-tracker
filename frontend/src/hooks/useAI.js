import { useState, useCallback } from 'react'
import client from '../api/client'

export function useAIAnalysis() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const analyzeFund = useCallback(async (fundCode, includePredictions = true) => {
    setLoading(true)
    setError(null)
    setData(null)
    try {
      const res = await client.post(`/ai/analyze/${fundCode}`, {
        fund_code: fundCode,
        include_predictions: includePredictions,
      })
      setData(res.data)
      return res.data
    } catch (err) {
      const msg = err.response?.data?.detail || 'AI分析失败，请稍后重试'
      setError(msg)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  const analyzePortfolio = useCallback(async (includePredictions = true) => {
    setLoading(true)
    setError(null)
    setData(null)
    try {
      const res = await client.post('/ai/portfolio', {
        include_predictions: includePredictions,
      })
      setData(res.data)
      return res.data
    } catch (err) {
      const msg = err.response?.data?.detail || 'AI分析失败，请稍后重试'
      setError(msg)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  return { data, loading, error, analyzeFund, analyzePortfolio, setData }
}
