import { FolderOpen } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function EmptyState({ icon: Icon, title, description, actionLabel, actionTo }) {
  const IconComp = Icon || FolderOpen

  return (
    <div className="text-center py-16">
      <IconComp className="w-16 h-16 text-slate-300 mx-auto mb-4" />
      <h3 className="text-lg font-medium text-slate-600 mb-2">{title || '暂无数据'}</h3>
      {description && <p className="text-sm text-slate-400 mb-6">{description}</p>}
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white
                     rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  )
}
