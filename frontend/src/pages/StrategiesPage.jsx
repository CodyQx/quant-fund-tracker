import { useState } from 'react'
import { Plus, Settings, Loader2 } from 'lucide-react'
import PageHeader from '../components/common/PageHeader'
import EmptyState from '../components/common/EmptyState'
import ErrorAlert from '../components/common/ErrorAlert'
import StrategyCard from '../components/trading/StrategyCard'
import StrategyForm from '../components/trading/StrategyForm'
import { useStrategies, useCreateStrategy, useUpdateStrategy, useDeleteStrategy } from '../hooks/useTrading'
import toast from 'react-hot-toast'

export default function StrategiesPage() {
  const { data, loading, error, refetch } = useStrategies()
  const { mutate: createStrategy, loading: creating } = useCreateStrategy()
  const { mutate: updateStrategy, loading: updating } = useUpdateStrategy()
  const { mutate: deleteStrategy } = useDeleteStrategy()

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)

  const strategies = data?.strategies || []

  const handleCreate = async (formData) => {
    const result = await createStrategy(formData, '/strategies')
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success('策略创建成功')
      setShowForm(false)
      refetch()
    }
  }

  const handleUpdate = async (formData) => {
    const result = await updateStrategy(formData, `/strategies/${editing.id}`)
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success('策略更新成功')
      setEditing(null)
      refetch()
    }
  }

  const handleDelete = async (strategy) => {
    if (!confirm(`确定删除策略「${strategy.name}」？`)) return
    const result = await deleteStrategy(null, `/strategies/${strategy.id}`)
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success('策略已删除')
      refetch()
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader
        title="策略配置"
        subtitle="创建和管理自动化交易策略"
      />

      <div className="flex justify-end mb-4">
        <button
          onClick={() => { setEditing(null); setShowForm(true) }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          新增策略
        </button>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
        </div>
      )}

      {error && <ErrorAlert message={error} onRetry={refetch} />}

      {!loading && !error && strategies.length === 0 && (
        <EmptyState
          icon={Settings}
          title="还没有交易策略"
          description="创建自动化策略，系统将根据规则生成买卖信号"
          actionLabel="创建第一个策略"
          onAction={() => setShowForm(true)}
        />
      )}

      {!loading && strategies.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {strategies.map((s) => (
            <StrategyCard
              key={s.id}
              strategy={s}
              onEdit={() => { setEditing(s); setShowForm(true) }}
              onDelete={() => handleDelete(s)}
            />
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {showForm && (
        <StrategyForm
          initial={editing}
          onSave={editing ? handleUpdate : handleCreate}
          onClose={() => { setShowForm(false); setEditing(null) }}
          loading={creating || updating}
        />
      )}
    </div>
  )
}
