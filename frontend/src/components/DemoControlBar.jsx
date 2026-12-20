import { useState } from 'react'
import { Flame, RotateCcw, Sun, TrendingDown, Wind, Zap } from 'lucide-react'
import { api } from '../api/client.js'

const SCENARIOS = [
  { id: 'fever', label: 'Cattle Fever', species: 'cattle', icon: Flame, style: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100' },
  { id: 'heat_stress', label: 'Goat Heat Stress', species: 'goat', icon: Sun, style: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100' },
  { id: 'low_activity', label: 'Sheep Lethargy', species: 'sheep', icon: TrendingDown, style: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100' },
  { id: 'coop_gas', label: 'Poultry Ammonia Spike', species: 'poultry', icon: Wind, style: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100' },
]

export default function DemoControlBar({ onDone }) {
  const [busy, setBusy] = useState(null)
  const [feedback, setFeedback] = useState(null)

  const handleInject = async (sc) => {
    setBusy(sc.id)
    setFeedback(null)
    try {
      const res = await api.injectDemoScenario({
        scenario: sc.id,
        species: sc.species,
      })
      setFeedback({
        type: 'success',
        text: `${res.animal_name} (${res.animal_tag}) → Risk ${res.risk_score}/100 (${res.is_anomaly ? 'Anomaly Flagged' : 'Normal'})`,
      })
      if (onDone) onDone()
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setBusy(null)
    }
  }

  const handleReset = async () => {
    setBusy('reset')
    setFeedback(null)
    try {
      await api.resetDemoData()
      setFeedback({ type: 'success', text: 'Demo herd & 24h telemetry reset to clean state.' })
      if (onDone) onDone()
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Live Hackathon Demo Controls</h3>
            <p className="text-xs text-slate-500">
              Inject a synthetic IoT fault immediately to demonstrate Isolation Forest detection.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SCENARIOS.map((sc) => {
            const Icon = sc.icon
            return (
              <button
                key={sc.id}
                type="button"
                disabled={busy !== null}
                onClick={() => handleInject(sc)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-50 ${sc.style}`}
              >
                <Icon className="w-3.5 h-3.5" />
                {busy === sc.id ? 'Injecting...' : sc.label}
              </button>
            )
          })}
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {busy === 'reset' ? 'Resetting...' : 'Reset Demo'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`mt-3 px-3 py-2 rounded-xl text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}
    </div>
  )
}
