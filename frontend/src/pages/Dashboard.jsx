import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  HeartPulse,
  ShieldCheck,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api/client.js'
import { usePolling } from '../hooks/usePolling.js'
import StatCard from '../components/StatCard.jsx'
import AlertCard from '../components/AlertCard.jsx'
import DemoControlBar from '../components/DemoControlBar.jsx'
import { formatRiskColor, getSpeciesMeta } from '../utils/formatters.js'

export default function Dashboard() {
  const { data, loading, error, lastUpdated, refresh } = usePolling(
    api.getDashboardSummary,
    4000
  )

  const handleAlertUpdate = async (id, status) => {
    await api.updateAlertStatus(id, status)
    refresh()
  }

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500 text-sm">
        Loading HerdSense AI telemetry overview...
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-rose-800">
        <h2 className="font-bold text-base">Backend Connection Error</h2>
        <p className="text-sm mt-1">{error}</p>
        <p className="text-xs mt-2 text-rose-600">
          Make sure FastAPI is running on <code>http://127.0.0.1:8000</code>.
        </p>
      </div>
    )
  }

  const speciesChartData = (data?.species_breakdown || []).map((s) => ({
    name: s.display_name,
    Healthy: s.healthy,
    Watch: s.watch,
    Critical: s.critical,
  }))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Farm Health Surveillance Overview
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time anomaly detection across cattle, goats, sheep, and poultry flocks.
          </p>
        </div>
        <div className="text-xs text-slate-500 flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-slate-200 font-medium text-emerald-700">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Polling live (4s)
          </span>
          {lastUpdated && (
            <span>Updated {lastUpdated.toLocaleTimeString()}</span>
          )}
        </div>
      </div>

      {/* Live Demo Controls */}
      <DemoControlBar onDone={refresh} />

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Monitored Units"
          value={data.total_units}
          subtitle={`${data.total_headcount.toLocaleString()} total headcount / birds`}
          icon={HeartPulse}
          tone="sky"
        />
        <StatCard
          title="Healthy Units"
          value={data.healthy_count}
          subtitle={`${data.watch_count} watch · ${data.critical_count} critical`}
          icon={ShieldCheck}
          tone="emerald"
        />
        <StatCard
          title="Active Alerts"
          value={data.active_alerts}
          subtitle={`${data.critical_alerts} critical requiring attention`}
          icon={AlertTriangle}
          tone={data.critical_alerts > 0 ? 'rose' : 'amber'}
        />
        <StatCard
          title="24h Anomaly Rate"
          value={`${data.anomaly_rate_pct}%`}
          subtitle={`${data.total_readings_24h} readings · ${data.models_ready}/4 AI models ready`}
          icon={BrainCircuit}
          tone="slate"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Anomaly Trend */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                24-Hour Risk Score Trend
              </h2>
              <p className="text-xs text-slate-500">
                Average Isolation Forest risk score (0–100) across the farm
              </p>
            </div>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.anomaly_trend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="riskFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', borderColor: '#e2e8f0', fontSize: '12px' }}
                />
                <Area
                  type="monotone"
                  dataKey="avg_risk_score"
                  name="Avg Risk Score"
                  stroke="#059669"
                  strokeWidth={2.2}
                  fill="url(#riskFill)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Species Health Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Health Status by Species
              </h2>
              <p className="text-xs text-slate-500">
                Healthy vs. Watch vs. Critical units per species model
              </p>
            </div>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={speciesChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#334155' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', borderColor: '#e2e8f0', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Healthy" stackId="a" fill="#10b981" radius={[0, 0, 4, 4]} isAnimationActive={false} />
                <Bar dataKey="Watch" stackId="a" fill="#f59e0b" isAnimationActive={false} />
                <Bar dataKey="Critical" stackId="a" fill="#e11d48" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Species Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {data.species_breakdown.map((s) => {
          const meta = getSpeciesMeta(s.species)
          return (
            <Link
              key={s.species}
              to={`/livestock?species=${s.species}`}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-emerald-300 hover:shadow-md transition-all"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{meta.badge}</span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{s.display_name}</h3>
                    <p className="text-[11px] text-slate-500 capitalize">
                      {s.tracking_mode} tracking
                    </p>
                  </div>
                </div>
                <span className={`text-sm font-bold ${formatRiskColor(s.avg_risk_score)}`}>
                  {s.avg_risk_score}
                </span>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>{s.unit_count} units ({s.total_headcount.toLocaleString()})</span>
                <span className="font-semibold text-emerald-700 flex items-center gap-1">
                  View <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </Link>
          )
        })}
      </div>

      {/* Active Alerts Snapshot */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Active Surveillance Alerts</h2>
          <Link
            to="/alerts"
            className="text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1"
          >
            Open Alert Center <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {data.recent_alerts.length === 0 ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-center text-emerald-800 text-sm">
            All monitored cattle, goats, sheep, and poultry flocks are currently within healthy baseline ranges.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {data.recent_alerts.map((alert) => (
              <AlertCard
                key={alert.id}
                alert={alert}
                onUpdateStatus={handleAlertUpdate}
                compact
              />
            ))}
          </div>
        )}
      </section>

      {/* Non-diagnostic disclaimer */}
      <p className="text-[11px] text-slate-400 text-center pt-2">
        {data.disclaimer}
      </p>
    </div>
  )
}
