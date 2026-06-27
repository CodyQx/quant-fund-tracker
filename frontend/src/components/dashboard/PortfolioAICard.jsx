import { useState } from 'react'
import { Bot, Sparkles, TrendingUp, TrendingDown, Minus, Shield, Loader2, RefreshCw, ChevronRight } from 'lucide-react'
import { useAIAnalysis } from '../../hooks/useAI'

function MarkdownContent({ text, maxHeight = false }) {
  if (!text) return null

  const lines = text.split('\n')
  const elements = []
  let inCodeBlock = false
  let codeContent = ''

  lines.forEach((line, i) => {
    if (line.startsWith('```')) {
      if (inCodeBlock) {
        elements.push(
          <pre key={i} className="bg-slate-800 rounded-lg p-3 my-2 overflow-x-auto">
            <code className="text-xs text-slate-300">{codeContent.trim()}</code>
          </pre>
        )
        codeContent = ''
      }
      inCodeBlock = !inCodeBlock
      return
    }

    if (inCodeBlock) {
      codeContent += line + '\n'
      return
    }

    if (line.startsWith('## ')) {
      elements.push(
        <h3 key={i} className="text-base font-semibold text-slate-800 mt-4 mb-2">
          {line.replace('## ', '')}
        </h3>
      )
    } else if (line.startsWith('### ')) {
      elements.push(
        <h4 key={i} className="text-sm font-semibold text-slate-700 mt-3 mb-1.5">
          {line.replace('### ', '')}
        </h4>
      )
    } else if (line.startsWith('- ')) {
      elements.push(
        <li key={i} className="text-sm text-slate-600 ml-4 list-disc">
          {line.replace('- ', '')}
        </li>
      )
    } else if (line.trim() === '') {
      elements.push(<div key={i} className="h-2" />)
    } else {
      const formatted = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      elements.push(
        <p
          key={i}
          className="text-sm text-slate-600 leading-relaxed"
          dangerouslySetInnerHTML={{ __html: formatted }}
        />
      )
    }
  })

  return <div className={maxHeight ? 'max-h-96 overflow-y-auto' : ''}>{elements}</div>
}

export default function PortfolioAICard() {
  const { data, loading, error, analyzePortfolio } = useAIAnalysis()
  const [hasAnalyzed, setHasAnalyzed] = useState(false)

  const handleAnalyze = async () => {
    await analyzePortfolio()
    setHasAnalyzed(true)
  }

  const riskColors = {
    low: 'text-emerald-600 bg-emerald-50',
    medium: 'text-amber-600 bg-amber-50',
    high: 'text-loss-600 bg-loss-50',
  }

  return (
    <div className="stat-card">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center">
            <Bot className="w-4 h-4 text-indigo-600" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-700">AI 投资顾问</h3>
            <p className="text-xs text-slate-400">基于持仓数据的智能分析</p>
          </div>
        </div>
        {hasAnalyzed && !loading && (
          <button
            onClick={handleAnalyze}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            刷新分析
          </button>
        )}
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-10 space-y-4">
          <div className="relative">
            <div className="w-14 h-14 rounded-2xl bg-indigo-100 flex items-center justify-center">
              <Loader2 className="w-7 h-7 text-indigo-500 animate-spin" />
            </div>
            <Sparkles className="w-4 h-4 text-amber-400 absolute -top-1 -right-1 animate-pulse" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-slate-700">AI 正在分析你的投资组合...</p>
            <p className="text-xs text-slate-400 mt-1">综合评估持仓结构、收益表现和风险水平</p>
          </div>
        </div>
      )}

      {/* Error */}
      {error && !loading && (
        <div className="text-center py-8">
          <p className="text-sm text-slate-500 mb-3">{error}</p>
          <button
            onClick={handleAnalyze}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700"
          >
            重试
          </button>
        </div>
      )}

      {/* Results */}
      {data && !loading && !error && (
        <div className="space-y-4">
          {/* Summary badges */}
          <div className="flex flex-wrap gap-3">
            {data.overall_assessment && (
              <div className="flex items-center gap-2 px-3 py-2 bg-indigo-50 rounded-lg">
                <Sparkles className="w-4 h-4 text-indigo-500" />
                <span className="text-sm font-medium text-indigo-700">
                  综合评估：{data.overall_assessment}
                </span>
              </div>
            )}
            {data.risk_level && (
              <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${riskColors[data.risk_level] || 'bg-slate-50'}`}>
                <Shield className="w-4 h-4" />
                <span className="text-sm font-medium">
                  风险等级：{data.risk_level === 'low' ? '低' : data.risk_level === 'medium' ? '中' : '高'}
                </span>
              </div>
            )}
          </div>

          {/* Per-fund suggestions */}
          {data.suggestions?.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">调仓建议</h4>
              <div className="space-y-1.5">
                {data.suggestions.map((s, i) => (
                  <div key={i} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg">
                    <div>
                      <span className="text-sm font-medium text-slate-700">{s.fund_code}</span>
                      {s.reason && (
                        <p className="text-xs text-slate-400 mt-0.5">{s.reason}</p>
                      )}
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                      s.action === '增持' ? 'text-profit-600 bg-profit-50' :
                      s.action === '减持' ? 'text-loss-600 bg-loss-50' :
                      s.action === '持有' ? 'text-sky-600 bg-sky-50' :
                      'text-amber-600 bg-amber-50'
                    }`}>
                      {s.action}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Key points */}
          {data.key_points?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {data.key_points.map((point, i) => (
                <span key={i} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                  <Sparkles className="w-3 h-3" />
                  {point}
                </span>
              ))}
            </div>
          )}

          {/* Full analysis */}
          <details className="group">
            <summary className="flex items-center gap-1 text-xs text-indigo-600 cursor-pointer hover:text-indigo-700 list-none">
              <ChevronRight className="w-3.5 h-3.5 transition-transform group-open:rotate-90" />
              查看完整分析报告
            </summary>
            <div className="mt-3">
              <MarkdownContent text={data.analysis} maxHeight />
            </div>
          </details>

          {/* Disclaimer */}
          <p className="text-xs text-slate-400 flex items-center gap-1 border-t border-slate-100 pt-3">
            <Shield className="w-3 h-3" />
            {data.disclaimer || '以上分析由AI生成，仅供参考，不构成投资建议。'}
          </p>
        </div>
      )}

      {/* Initial state */}
      {!hasAnalyzed && !loading && !error && (
        <div className="text-center py-8">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center mx-auto mb-3">
            <Bot className="w-7 h-7 text-indigo-400" />
          </div>
          <p className="text-sm text-slate-600 mb-1">让AI帮你分析投资组合</p>
          <p className="text-xs text-slate-400 mb-4">综合评估持仓结构、收益表现和风险水平</p>
          <button
            onClick={handleAnalyze}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            开始分析
          </button>
        </div>
      )}
    </div>
  )
}
