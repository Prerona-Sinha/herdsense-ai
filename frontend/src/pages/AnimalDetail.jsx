import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Flame, Sun, TrendingDown, Wind } from 'lucide-react'
import { api } from '../api/client.js'
import { usePolling } from '../hooks/usePolling.js'
import StatusBadge from '../components/StatusBadge.jsx'
import TelemetryChart from '../components/TelemetryChart.jsx'
import AlertCard from '../components/AlertCard.jsx'
import { formatRiskBar, formatRiskColor, getSpeciesMeta } from '../utils/formatters.js'

export default function AnimalDetail() {
  const { id } = useParams()
  const [injecting, setInjecting] = useState(null)

  const fetcher = useCallback(() => api.getAnimalDetail(id, 60), [id])
  const { data: animal, loading, error, refresh } = usePolling(fetcher, 4000)

  const handleInject = async (scenario) => {
    setInjecting(scenario)
    try {
      await api.injectDemoScenario({ animal_id: Number(id), scenario })
      refresh()
    } finally {
      setInjecting(null)
    }
  }

  const handleAlertUpdate = async (alertId, status) => {
    await api.updateAlertStatus(alertId, status)
    refresh()
  }

  if (loading && !animal) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-slate-500">
        Loading unit telemetry...
      </div>
    )
  }

  if (error || !animal) {
    return (
      <div className="space-y-4">
        <Link to="/livestock" className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to Livestock
        </Link>
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-rose-800 text-sm">
          {error || 'Unit not found.'}
        </div>
      </div>
    )
  }

  const meta = getSpeciesMeta(animal.species)
  const latest = animal.latest_reading
  const ranges = animal.species_ranges || {}

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div>
          <Link
            to="/livestock"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Livestock Directory
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-3xl">{meta.badge}</span>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {animal.name}
            </h1>
            <StatusBadge status={animal.status} />
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Tag <strong>{animal.tag_id}</strong> · {meta.label} ({animal.tracking_mode}) · {animal.barn_zone}
            {animal.tracking_mode === 'flock' ? ` · ${animal.flock_size} birds` : ` · ${animal.age_months} mo · ${animal.weight_kg} kg`}
          </p>
        </div>

        {/* Unit-specific demo buttons */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={injecting !== null}
            onClick={() => handleInject('fever')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 disabled:opacity-50"
          >
            <Flame className="w-3.5 h-3.5" /> Simulate Fever
          </button>
          <button
            type="button"
            disabled={injecting !== null}
            onClick={() => handleInject('heat_stress')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 disabled:opacity-50"
          >
            <Sun className="w-3.5 h-3.5" /> Heat Stress
          </button>
          <button
            type="button"
            disabled={injecting !== null}
            onClick={() => handleInject('low_activity')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 disabled:opacity-50"
          >
            <TrendingDown className="w-3.5 h-3.5" /> Low Activity
          </button>
          {animal.uses_air_quality && (
            <button
              type="button"
              disabled={injecting !== null}
              onClick={() => handleInject('coop_gas')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 disabled:opacity-50"
            >
              <Wind className="w-3.5 h-3.5" /> Ammonia Spike
            </button>
          )}
        </div>
      </div>

      {/* Latest Risk & Explainability Panel */}
      {latest && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="flex flex-col justify-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Latest Isolation Forest Risk Score
            </p>
            <div className="flex items-baseline gap-2 mt-2">
              <span className={`text-4xl font-bold ${formatRiskColor(latest.risk_score)}`}>
                {latest.risk_score.toFixed(1)}
              </span>
              <span className="text-sm text-slate-400">/ 100</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden mt-3">
              <div
                className={`h-full rounded-full transition-all ${formatRiskBar(latest.risk_score)}`}
                style={{ width: `${Math.min(100, latest.risk_score)}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Raw anomaly score: <code className="text-slate-700">{latest.anomaly_score}</code> ·
              Scenario label: <strong className="capitalize">{latest.scenario_label}</strong>
            </p>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Explainability: Top Sensor Deviations vs. {meta.label} Norm
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(animal.latest_factors || []).map((f) => {
                const absZ = Math.min(100, (Math.abs(f.z_score) / 5) * 100)
                const barColor =
                  f.direction === 'normal'
                    ? 'bg-emerald-500'
                    : Math.abs(f.z_score) >= 3
                    ? 'bg-rose-500'
                    : 'bg-amber-500'
                return (
                  <div
                    key={f.feature}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{f.label}</span>
                      <span className="font-bold text-slate-900">
                        {f.value} {f.unit}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                      <span>Norm: {f.normal_min}–{f.normal_max}</span>
                      <span className="font-semibold uppercase">
                        {f.direction} (z={f.z_score})
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${absZ}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Telemetry Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <TelemetryChart
          title={ranges.body_temp_c?.label || 'Body Temperature'}
          unit="°C"
          data={animal.recent_readings}
          dataKey="body_temp_c"
          color="#e11d48"
          normalMin={ranges.body_temp_c?.min}
          normalMax={ranges.body_temp_c?.max}
        />
        <TelemetryChart
          title={ranges.heart_rate_bpm?.label || 'Heart Rate'}
          unit="bpm"
          data={animal.recent_readings}
          dataKey="heart_rate_bpm"
          color="#d97706"
          normalMin={ranges.heart_rate_bpm?.min}
          normalMax={ranges.heart_rate_bpm?.max}
        />
        <TelemetryChart
          title={ranges.activity_index?.label || 'Activity Index'}
          unit="idx"
          data={animal.recent_readings}
          dataKey="activity_index"
          color="#059669"
          normalMin={ranges.activity_index?.min}
          normalMax={ranges.activity_index?.max}
        />
        <TelemetryChart
          title={animal.secondary_metric_label}
          unit={animal.secondary_metric_unit}
          data={animal.recent_readings}
          dataKey="intake_or_rumination"
          color="#6366f1"
          normalMin={ranges.intake_or_rumination?.min}
          normalMax={ranges.intake_or_rumination?.max}
        />
        <TelemetryChart
          title={ranges.ambient_temp_c?.label || 'Ambient Temperature'}
          unit="°C"
          data={animal.recent_readings}
          dataKey="ambient_temp_c"
          color="#0ea5e9"
          normalMin={ranges.ambient_temp_c?.min}
          normalMax={ranges.ambient_temp_c?.max}
        />
        {animal.uses_air_quality ? (
          <TelemetryChart
            title="Coop NH₃ / Air Quality Proxy"
            unit="ppm"
            data={animal.recent_readings}
            dataKey="air_quality_ppm"
            color="#0284c7"
            normalMin={ranges.air_quality_ppm?.min}
            normalMax={ranges.air_quality_ppm?.max}
          />
        ) : (
          <TelemetryChart
            title="Barn Humidity"
            unit="%"
            data={animal.recent_readings}
            dataKey="humidity_pct"
            color="#0284c7"
            normalMin={ranges.humidity_pct?.min}
            normalMax={ranges.humidity_pct?.max}
          />
        )}
      </div>

      {/* Alert History */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Alert History</h2>
        {animal.alerts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500 text-center">
            No alerts recorded for this unit yet.
          </div>
        ) : (
          <div className="space-y-3">
            {animal.alerts.map((alert) => (
              <AlertCard
                key={alert.id}
                alert={alert}
                onUpdateStatus={handleAlertUpdate}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
