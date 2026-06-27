import { AlertCircle, RefreshCw } from 'lucide-react'

export default function ErrorAlert({ message, onRetry }) {
  return (
    <div className="bg-loss-50 border border-loss-100 rounded-xl p-6 text-center">
      <AlertCircle className="w-10 h-10 text-loss-500 mx-auto mb-3" />
      <p className="text-loss-600 font-medium mb-1">加载失败</p>
      <p className="text-sm text-slate-600 mb-4">{message || '未知错误'}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200
                     rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          重试
        </button>
      )}
    </div>
  )
}
