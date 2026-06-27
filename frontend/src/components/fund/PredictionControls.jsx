import { PREDICTION_MODELS, LOOKBACK_OPTIONS } from '../../utils/constants'

export default function PredictionControls({
  model, setModel,
  lookbackDays, setLookbackDays,
  projectDays, setProjectDays,
  rsiPeriod, setRsiPeriod,
  periods, setPeriods,
  onRun,
  loading,
}) {
  const showProjectDays = !['sma', 'ema', 'rsi'].includes(model)
  const showPeriods = ['sma', 'ema'].includes(model)
  const showRsiPeriod = model === 'rsi'

  return (
    <div className="flex flex-wrap items-center gap-3 mb-4">
      <div className="flex bg-slate-100 rounded-lg p-1 flex-wrap">
        {PREDICTION_MODELS.map((m) => (
          <button
            key={m.value}
            onClick={() => setModel(m.value)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              model === m.value
                ? 'bg-white text-slate-800 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
            title={m.desc}
          >
            {m.label}
          </button>
        ))}
      </div>

      <select
        value={lookbackDays}
        onChange={(e) => setLookbackDays(Number(e.target.value))}
        className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-600 outline-none focus:ring-2 focus:ring-emerald-500"
      >
        {LOOKBACK_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>

      {showProjectDays && (
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">预测天数:</span>
          <input
            type="number"
            value={projectDays}
            onChange={(e) => setProjectDays(Number(e.target.value))}
            min={5}
            max={60}
            className="w-16 px-2 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-600 outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      )}

      {showPeriods && (
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">周期:</span>
          <input
            type="text"
            value={periods}
            onChange={(e) => setPeriods(e.target.value)}
            className="w-20 px-2 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-600 outline-none focus:ring-2 focus:ring-emerald-500"
            placeholder="5,10,20,60"
          />
        </div>
      )}

      {showRsiPeriod && (
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">RSI周期:</span>
          <input
            type="number"
            value={rsiPeriod}
            onChange={(e) => setRsiPeriod(Number(e.target.value))}
            min={5}
            max={30}
            className="w-14 px-2 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-600 outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      )}

      <button
        onClick={onRun}
        disabled={loading}
        className="px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium
                   hover:bg-emerald-700 disabled:opacity-50 transition-colors"
      >
        {loading ? '计算中...' : '开始预测'}
      </button>
    </div>
  )
}
