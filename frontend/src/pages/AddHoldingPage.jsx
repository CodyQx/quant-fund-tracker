import PageHeader from '../components/common/PageHeader'
import AddHoldingForm from '../components/add-holding/AddHoldingForm'

export default function AddHoldingPage() {
  return (
    <div className="max-w-2xl mx-auto">
      <PageHeader
        title="添加持仓"
        subtitle="手动录入你的基金持仓信息"
      />
      <AddHoldingForm />
    </div>
  )
}
