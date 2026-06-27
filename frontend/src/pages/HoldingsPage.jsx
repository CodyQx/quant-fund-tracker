import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import HoldingsTable from '../components/holdings/HoldingsTable'
import EditHoldingSheet from '../components/holdings/EditHoldingSheet'
import DeleteConfirmDialog from '../components/holdings/DeleteConfirmDialog'
import { TableSkeleton } from '../components/common/LoadingSkeleton'
import ErrorAlert from '../components/common/ErrorAlert'
import EmptyState from '../components/common/EmptyState'
import PageHeader from '../components/common/PageHeader'
import { useHoldings, useUpdateHolding, useDeleteHolding } from '../hooks/useHoldings'

export default function HoldingsPage() {
  const { data: holdings, loading, error, refetch } = useHoldings()
  const { mutate: updateMutate, loading: updating } = useUpdateHolding()
  const { mutate: deleteMutate, loading: deleting } = useDeleteHolding()

  const [editing, setEditing] = useState(null)
  const [deletingItem, setDeletingItem] = useState(null)

  const handleEdit = async (formData) => {
    const result = await updateMutate(formData, editing.id)
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success('持仓更新成功')
      setEditing(null)
      refetch()
    }
  }

  const handleDelete = async () => {
    const result = await deleteMutate(null, deletingItem.id)
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success('持仓已删除')
      setDeletingItem(null)
      refetch()
    }
  }

  if (loading) return <TableSkeleton />
  if (error) return <ErrorAlert message={error} onRetry={refetch} />

  return (
    <div>
      <PageHeader
        title="持仓明细"
        subtitle={holdings?.length ? `共 ${holdings.length} 笔持仓` : undefined}
        action={
          <Link
            to="/add"
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg
                       text-sm font-medium hover:bg-emerald-700 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            添加持仓
          </Link>
        }
      />

      {!holdings?.length ? (
        <EmptyState
          title="还没有持仓记录"
          description="添加你的第一笔基金持仓"
          actionLabel="添加持仓"
          actionTo="/add"
        />
      ) : (
        <HoldingsTable
          holdings={holdings}
          onEdit={setEditing}
          onDelete={setDeletingItem}
        />
      )}

      <EditHoldingSheet
        holding={editing}
        open={!!editing}
        onClose={() => setEditing(null)}
        onSave={handleEdit}
        loading={updating}
      />

      <DeleteConfirmDialog
        holding={deletingItem}
        open={!!deletingItem}
        onClose={() => setDeletingItem(null)}
        onConfirm={handleDelete}
        loading={deleting}
      />
    </div>
  )
}
