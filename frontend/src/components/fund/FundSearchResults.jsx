import { Link } from 'react-router-dom'

export default function FundSearchResults({ results }) {
  if (!results?.length) return null

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {results.map((fund) => (
        <Link
          key={fund.code}
          to={`/funds/${fund.code}`}
          className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 hover:shadow-md
                     hover:border-emerald-200 transition-all group"
        >
          <div className="flex items-start justify-between mb-2">
            <h3 className="text-sm font-semibold text-slate-800 group-hover:text-emerald-600 transition-colors line-clamp-2">
              {fund.name}
            </h3>
          </div>
          <p className="text-xs text-slate-400 mb-3">代码: {fund.code}</p>
          {fund.type && (
            <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-sky-50 text-sky-600">
              {fund.type}
            </span>
          )}
        </Link>
      ))}
    </div>
  )
}
