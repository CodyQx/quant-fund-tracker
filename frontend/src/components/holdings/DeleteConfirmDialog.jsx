import { AlertTriangle } from 'lucide-react'

export default function DeleteConfirmDialog({ holding, open, onClose, onConfirm, loading }) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl max-w-sm w-full p-6">
        <div className="text-center">
          <div className="w-12 h-12 bg-loss-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-6 h-6 text-loss-500" />
          </div>
          <h3 className="text-lg font-semibold text-slate-900 mb-2">确认删除</h3>
          <p className="text-sm text-slate-600 mb-1">
            确定要删除 <strong>{holding?.fund_name || holding?.fund_code}</strong> 的持仓记录吗？
          </p>
          <p className="text-xs text-slate-400 mb-6">此操作不可撤销</p>
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors">
            取消
          </button>
          <button onClick={onConfirm} disabled={loading} className="flex-1 px-4 py-2.5 bg-loss-500 text-white rounded-lg text-sm font-medium hover:bg-loss-600 disabled:opacity-50 transition-colors">
            {loading ? '删除中...' : '确认删除'}
          </button>
        </div>
      </div>
    </div>
  )
}
