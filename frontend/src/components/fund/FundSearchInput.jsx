import { Search, Loader2 } from 'lucide-react'

export default function FundSearchInput({ value, onChange, onSearch, loading, large }) {
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') onSearch()
  }

  return (
    <div className="relative">
      <Search className={`absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 ${large ? 'w-5 h-5' : 'w-4 h-4'}`} />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="输入基金代码或名称..."
        className={`w-full bg-white border border-slate-200 rounded-xl outline-none transition-all
                   focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500
                   ${large ? 'pl-12 pr-4 py-4 text-base' : 'pl-10 pr-4 py-3 text-sm'}`}
      />
      {loading && (
        <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 animate-spin" />
      )}
    </div>
  )
}
