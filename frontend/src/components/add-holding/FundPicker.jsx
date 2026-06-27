import { useState, useEffect, useRef, useCallback } from 'react'
import { Search, Loader2 } from 'lucide-react'
import { useSearchFunds } from '../../hooks/useFunds'

export default function FundPicker({ value, onChange }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const { results, loading, search } = useSearchFunds()
  const wrapperRef = useRef(null)
  const debounceRef = useRef(null)

  // Debounced search
  const handleInput = useCallback((e) => {
    const val = e.target.value
    setQuery(val)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      if (val.length >= 2) {
        search(val)
        setOpen(true)
      } else {
        setOpen(false)
      }
    }, 300)
  }, [search])

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const selectFund = (fund) => {
    onChange(fund)
    setQuery(`${fund.code} ${fund.name}`)
    setOpen(false)
  }

  return (
    <div ref={wrapperRef} className="relative">
      <label className="block text-sm font-medium text-slate-700 mb-1">基金搜索</label>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={handleInput}
          onFocus={() => { if (results.length) setOpen(true) }}
          placeholder="输入基金代码或名称搜索..."
          className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg text-sm
                     focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
        />
        {loading && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 animate-spin" />}
      </div>

      {open && results.length > 0 && (
        <div className="absolute z-20 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {results.map((fund) => (
            <button
              key={fund.code}
              type="button"
              onClick={() => selectFund(fund)}
              className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors border-b border-slate-50 last:border-0"
            >
              <p className="text-sm font-medium text-slate-800">{fund.code} {fund.name}</p>
              {fund.type && <p className="text-xs text-slate-400 mt-0.5">{fund.type}</p>}
            </button>
          ))}
        </div>
      )}

      {open && query.length >= 2 && !loading && results.length === 0 && (
        <div className="absolute z-20 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg p-4 text-center">
          <p className="text-sm text-slate-400">未找到匹配的基金</p>
        </div>
      )}

      {value && (
        <div className="mt-2 px-3 py-2 bg-emerald-50 rounded-lg inline-flex items-center gap-2">
          <span className="text-sm font-medium text-emerald-700">{value.code}</span>
          <span className="text-sm text-emerald-600">{value.name}</span>
          <button type="button" onClick={() => { onChange(null); setQuery('') }} className="text-emerald-400 hover:text-emerald-600">
            ×
          </button>
        </div>
      )}
    </div>
  )
}
