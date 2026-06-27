import { useState } from 'react'
import { useSearchFunds } from '../hooks/useFunds'
import FundSearchInput from '../components/fund/FundSearchInput'
import FundSearchResults from '../components/fund/FundSearchResults'
import PageHeader from '../components/common/PageHeader'
import EmptyState from '../components/common/EmptyState'
import { Search } from 'lucide-react'

export default function FundSearchPage() {
  const [query, setQuery] = useState('')
  const { results, loading, search } = useSearchFunds()

  const handleSearch = () => {
    if (query.length >= 2) search(query)
  }

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader title="基金搜索" subtitle="搜索基金代码或名称查看详情" />

      <div className="mb-6">
        <FundSearchInput
          value={query}
          onChange={setQuery}
          onSearch={handleSearch}
          loading={loading}
          large
        />
      </div>

      {results.length > 0 ? (
        <FundSearchResults results={results} />
      ) : query.length >= 2 && !loading ? (
        <EmptyState
          icon={Search}
          title="未找到基金"
          description={`没有找到与"${query}"相关的基金`}
        />
      ) : !query ? (
        <EmptyState
          icon={Search}
          title="搜索基金"
          description="输入基金代码(如110020)或名称(如沪深300)开始搜索"
        />
      ) : null}
    </div>
  )
}
