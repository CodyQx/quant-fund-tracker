import { useState } from 'react'
import { Bot, Sparkles, TrendingUp, TrendingDown, Minus, Shield, Loader2, RefreshCw } from 'lucide-react'
import { useAIAnalysis } from '../../hooks/useAI'

const RECOMMENDATION_MAP = {
  buy: { label: '买入', icon: TrendingUp, color: 'text-profit-600 bg-profit-50', border: 'border-profit-200' },
  hold: { label: '持有', icon: Minus, color: 'text-sky-600 bg-sky-50', border: 'border-sky-200' },
  sell: { label: '卖出', icon: TrendingDown, color: 'text-loss-600 bg-loss-50', border: 'border-loss-200' },
  wait: { label: '观望', icon: Shield, color: 'text-amber-600 bg-amber-50', border: 'border-amber-200' },
}

const CONFIDENCE_MAP = {
  high: { label: '高置信度', color: 'text-emerald-600 bg-emerald-50' },
  medium: { label: '中等置信度', color: 'text-amber-600 bg-amber-50' },
  low: { label: '低置信度', color: 'text-slate-500 bg-slate-100' },
}

function MarkdownContent({ text }) {
  if (!text) return null

  // Simple markdown renderer
  const lines = text.split('\n')
  const elements = []
  let inCodeBlock = false
  let codeContent = ''

  lines.forEach((line, i) => {
    if (line.startsWith('```')) {
      if (inCodeBlock) {
        elements.push(
          <pre key={i} className="bg-slate-100 rounded-lg p-3 my-2 overflow-x-auto">
            <code className="text-xs text-slate-700">{codeContent.trim()}</code>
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

    // Headings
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
    }
    // List items
    else if (line.startsWith('- ')) {
      elements.push(
        <li key={i} className="text-sm text-slate-600 ml-4 list-disc">
          {line.replace('- ', '')}
        </li>
      )
    }
    // Bold text
    else if (line.startsWith('**') && line.endsWith('**')) {
      elements.push(
        <p key={i} className="text-sm font-semibold text-slate-700 my-1">
          {line.replace(/\*\*/g, '')}
        </p>
      )
    }
    // Empty line
    else if (line.trim() === '') {
      elements.push(<div key={i} className="h-2" />)
    }
    // Normal text
    else {
      // Inline bold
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

  return <div>{elements}</div>
}

export default function AIAnalysisCard({ fundCode, fundName }) {
  const { data, loading, error, analyzeFund } = useAIAnalysis()
  const [hasAnalyzed, setHasAnalyzed] = useState(false)

  const handleAnalyze = async () => {
    await analyzeFund(fundCode)
    setHasAnalyzed(true)
  }

  const rec = data?.recommendation ? RECOMMENDATION_MAP[data.recommendation] : null
  const conf = data?.confidence ? CONFIDENCE_MAP[data.confidence] : null

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center">
            <Bot className="w-4 h-4 text-indigo-600" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-700">AI 智能分析</h3>
            <p className="text-xs text-slate-400">基于历史数据与量化模型的综合研判</p>
          </div>
        </div>
        {hasAnalyzed && !loading && (
          <button
            onClick={handleAnalyze}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            重新分析
          </button>
        )}
      </div>

      {/* Loading state */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-12 space-y-4">
          <div className="relative">
            <div className="w-16 h-16 rounded-2xl bg-indigo-100 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
            </div>
            <Sparkles className="w-5 h-5 text-amber-400 absolute -top-1 -right-1 animate-pulse" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-slate-700">AI 正在分析中...</p>
            <p className="text-xs text-slate-400 mt-1">正在综合分析历史净值、技术指标和预测数据</p>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && !loading && (
        <div className="text-center py-8">
          <div className="w-12 h-12 rounded-full bg-loss-50 flex items-center justify-center mx-auto mb-3">
            <Shield className="w-6 h-6 text-loss-500" />
          </div>
          <p className="text-sm text-slate-600 mb-3">{error}</p>
          <button
            onClick={handleAnalyze}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            重试
          </button>
        </div>
      )}

      {/* Result */}
      {data && !loading && !error && (
        <div className="space-y-4">
          {/* Recommendation badge */}
          {rec && (
            <div className={`flex items-center gap-3 p-4 rounded-xl border ${rec.border} ${rec.color.replace('text-profit-600 bg-profit-50', 'bg-profit-50').replace('text-sky-600 bg-sky-50', 'bg-sky-50').replace('text-loss-600 bg-loss-50', 'bg-loss-50').replace('text-amber-600 bg-amber-50', 'bg-amber-50')}`}>
              <rec.icon className={`w-8 h-8 ${rec.color.split(' ')[0]}`} />
              <div>
                <p className={`text-lg font-bold ${rec.color.split(' ')[0]}`}>
                  建议：{rec.label}
                </p>
                {conf && (
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${conf.color}`}>
                    {conf.label}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Key points */}
          {data.key_points?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {data.key_points.map((point, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700"
                >
                  <Sparkles className="w-3 h-3" />
                  {point}
                </span>
              ))}
            </div>
          )}

          {/* Analysis content */}
          <div className="prose prose-sm max-w-none">
            <MarkdownContent text={data.analysis} />
          </div>

          {/* Disclaimer */}
          <div className="border-t border-slate-100 pt-3">
            <p className="text-xs text-slate-400 flex items-center gap-1">
              <Shield className="w-3 h-3" />
              {data.disclaimer || '以上分析由AI生成，仅供参考，不构成投资建议。'}
            </p>
          </div>
        </div>
      )}

      {/* Initial state */}
      {!hasAnalyzed && !loading && !error && (
        <div className="text-center py-10">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 flex items-center justify-center mx-auto mb-4">
            <Bot className="w-8 h-8 text-indigo-400" />
          </div>
          <p className="text-sm text-slate-600 mb-1">让AI帮你分析 {fundName || '这只基金'}</p>
          <p className="text-xs text-slate-400 mb-5">综合历史走势、技术指标和预测数据，给出买卖建议</p>
          <button
            onClick={handleAnalyze}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            开始AI分析
          </button>
        </div>
      )}
    </div>
  )
}
