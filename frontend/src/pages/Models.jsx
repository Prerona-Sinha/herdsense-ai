import { useState } from 'react'
import { BrainCircuit, CheckCircle2, RefreshCw } from 'lucide-react'
import { api } from '../api/client.js'
import { usePolling } from '../hooks/usePolling.js'
import { formatDateTime, getSpeciesMeta } from '../utils/formatters.js'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export default function Models() {
  const { data: models, loading, refresh } = usePolling(api.getModelStatus, 15000)
  const [retraining, setRetraining] = useState(false)
  const [message, setMessage] = useState(null)

  const handleRetrain = async () => {
    setRetraining(true)
    setMessage(null)
    try {
      await api.retrainModels()
      await refresh()
      setMessage('All 4 per-species Isolation Forest models were retrained and hot-reloaded.')
    } catch (err) {
      setMessage(`Error: ${err.message}`)
    } finally {
      setRetraining(false)
    }
  }

  const chartData = (models || []).map((m) => ({
    species: m.display_name || m.species,
    Precision: Math.round(m.validation_precision * 100),
    Recall: Math.round(m.validation_recall * 100),
    F1: Math.round(m.validation_f1 * 100),
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            AI Models — Per-Species Isolation Forest
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Each species uses an independent StandardScaler + Isolation Forest trained on healthy physiological baselines.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRetrain}
          disabled={retraining}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${retraining ? 'animate-spin' : ''}`} />
          {retraining ? 'Retraining...' : 'Retrain All Models'}
        </button>
      </div>

      {message && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 text-xs font-medium text-emerald-800">
          {message}
        </div>
      )}

      {/* Why per-species callout */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
          <BrainCircuit className="w-5 h-5" />
        </div>
        <div className="text-sm text-slate-600 leading-relaxed">
          <strong className="text-slate-900">Why four separate models?</strong> A healthy chicken has a body temperature of ~41.2°C and ~275 bpm heart rate, while a healthy cow is ~38.6°C and ~66 bpm. Training one Isolation Forest per species prevents cross-species false alarms and lets HerdSense AI pinpoint subtle deviations accurately.
        </div>
      </div>

      {/* Metrics chart */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900 mb-1">
          Synthetic Fault Validation Performance (%)
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Evaluated on held-out labeled normal samples vs. injected fever, heat stress, lethargy, and ammonia-spike scenarios.
        </p>
        <div className="h-[260px] w-full">
          {loading && !models ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-400">
              Loading model metrics...
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="species" tick={{ fontSize: 12, fill: '#334155' }} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#e2e8f0', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Precision" fill="#059669" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="Recall" fill="#0ea5e9" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="F1" fill="#6366f1" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Model Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(models || []).map((m) => {
          const meta = getSpeciesMeta(m.species)
          return (
            <div
              key={m.species}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl">{meta.badge}</span>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {m.display_name || meta.label} Model
                    </h3>
                    <p className="text-xs text-slate-500">
                      Isolation Forest v{m.model_version} · {m.training_samples} baseline samples
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {m.artifact_loaded ? 'Loaded' : 'Disk'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-slate-100 text-center">
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="text-[11px] font-medium text-slate-500">Precision</p>
                  <p className="text-lg font-bold text-emerald-700">
                    {(m.validation_precision * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="text-[11px] font-medium text-slate-500">Recall</p>
                  <p className="text-lg font-bold text-sky-700">
                    {(m.validation_recall * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <p className="text-[11px] font-medium text-slate-500">F1 Score</p>
                  <p className="text-lg font-bold text-indigo-700">
                    {(m.validation_f1 * 100).toFixed(1)}%
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                <span>Contamination: {(m.contamination * 100).toFixed(0)}%</span>
                <span>Trained: {formatDateTime(m.trained_at)}</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
