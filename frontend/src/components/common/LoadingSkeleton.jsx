export function CardSkeleton() {
  return (
    <div className="stat-card animate-pulse">
      <div className="skeleton h-3 w-20 rounded mb-3" />
      <div className="skeleton h-7 w-36 rounded mb-2" />
      <div className="skeleton h-4 w-16 rounded" />
    </div>
  )
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
      <div className="space-y-4">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-4 animate-pulse">
            <div className="skeleton h-4 w-16 rounded" />
            <div className="skeleton h-4 w-24 rounded flex-1" />
            <div className="skeleton h-4 w-20 rounded" />
            <div className="skeleton h-4 w-20 rounded" />
            <div className="skeleton h-4 w-24 rounded" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function ChartSkeleton() {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 animate-pulse">
      <div className="skeleton h-5 w-32 rounded mb-4" />
      <div className="skeleton h-64 w-full rounded" />
    </div>
  )
}

export function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="skeleton h-8 w-48 rounded" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
      <ChartSkeleton />
    </div>
  )
}
