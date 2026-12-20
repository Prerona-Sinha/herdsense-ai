import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, AlertTriangle, ArrowRight, BrainCircuit, HeartPulse, RefreshCw, ShieldCheck, Zap } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import AdminGate from '../components/AdminGate.jsx'
import { supabase } from '../lib/supabase.js'

const SPECIES_LABEL = { cattle: 'Cattle', buffalo: 'Buffalo', goat: 'Goat', sheep: 'Sheep', poultry: 'Poultry' }
const SEV_CLASS = { critical: 'bg-red-100 text-red-700', watch: 'bg-amber-100 text-amber-700', info: 'bg-slate-100 text-slate-700' }

function Stat({ icon: Icon, title, value, subtitle, tone }) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-slate-500 uppercase">{title}</p>
        <Icon className={'w-5 h-5 ' + tone} />
      </div>
      <p className="text-3xl font-bold text-slate-900 mt-1">{value}</p>
      <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
    </div>
  )
}

function DashboardInner() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [updated, setUpdated] = useState(null)

  const load = useCallback(async () => {
    setBusy(true)
    await supabase.rpc('simulate_tick')
    const { data: d, error: e } = await supabase.rpc('admin_dashboard_data')
    if (e) setError(e.message + ' (run supabase/migrations/0006_admin_dashboard.sql if you have not yet)')
    else {
      setData(d)
      setError('')
      setUpdated(new Date())
    }
    setBusy(false)
  }, [])

  useEffect(() => {
    load()
    const id = setInterval(load, 10000)
    return () => clearInterval(id)
  }, [load])

  async function injectDemo() {
    setNote('')
    const { data: n, error: e } = await supabase.rpc('demo_inject_anomaly', { p_species: null })
    if (e) setError(e.message)
    else setNote(n > 0 ? 'Demo problem started on a random animal. An alert appears within a minute.' : 'No animals to test yet.')
    load()
  }

  if (!data) {
    return error ? (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-rose-800">{error}</div>
    ) : (
      <p className="text-slate-500">Loading overview...</p>
    )
  }

  const speciesChart = data.species.map((s) => ({ name: SPECIES_LABEL[s.species] || s.species, Healthy: s.healthy, Watch: s.watch, Critical: s.critical }))
  const trend = data.trend.map((t) => ({ bucket: new Date(t.hour).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), avg_risk: Number(t.avg_risk) }))
  const anomalyPct = data.predictions_24h > 0 ? ((data.anomalies_24h / data.predictions_24h) * 100).toFixed(1) : '0.0'

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Farm Health Overview</h1>
          <p className="text-sm text-slate-500 mt-1">Live data from every farmer account: animals, virtual sensors and alerts.</p>
        </div>
        <div className="flex items-center gap-3 text-sm text-slate-500 flex-wrap">
          {updated && <span>Updated {updated.toLocaleTimeString()}</span>}
          <button type="button" onClick={injectDemo} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-medium">
            <Zap className="w-4 h-4" />
            Simulate a problem
          </button>
          <button type="button" onClick={load} disabled={busy} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-medium disabled:opacity-60">
            <RefreshCw className={'w-4 h-4 ' + (busy ? 'animate-spin' : '')} />
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 p-3">{error}</div>}
      {note && <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 p-3">{note}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat icon={HeartPulse} tone="text-sky-600" title="Animals monitored" value={data.total_animals} subtitle={data.devices + ' virtual devices, ' + data.farmers + ' farmers'} />
        <Stat icon={ShieldCheck} tone="text-emerald-600" title="Healthy animals" value={data.healthy} subtitle={data.watch + ' watch, ' + data.critical + ' critical'} />
        <Stat icon={AlertTriangle} tone={data.critical_alerts > 0 ? 'text-rose-600' : 'text-amber-600'} title="Active alerts" value={data.active_alerts} subtitle={data.critical_alerts + ' critical'} />
        <Stat icon={BrainCircuit} tone="text-slate-600" title="24h anomaly rate" value={anomalyPct + '%'} subtitle={data.readings_24h + ' readings in 24 hours'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">24-hour risk score trend</h2>
              <p className="text-xs text-slate-500">Average risk score (0 to 100) across all farms, in 4-minute steps</p>
            </div>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#e2e8f0', fontSize: '12px' }} />
                <Area type="monotone" dataKey="avg_risk" name="Avg risk score" stroke="#059669" strokeWidth={2.2} fill="#05966922" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">Health status by species</h2>
          <p className="text-xs text-slate-500 mb-3">Number of animals that are healthy, on watch or critical</p>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={speciesChart} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#334155' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#e2e8f0', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Healthy" stackId="a" fill="#10b981" isAnimationActive={false} />
                <Bar dataKey="Watch" stackId="a" fill="#f59e0b" isAnimationActive={false} />
                <Bar dataKey="Critical" stackId="a" fill="#e11d48" isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {data.species.map((s) => (
          <Link key={s.species} to="/livestock" className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-emerald-300">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{SPECIES_LABEL[s.species] || s.species}</h3>
              <span className="text-sm font-bold text-emerald-700">{s.avg_risk}</span>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span>{s.total} animals</span>
              <span className="font-semibold text-emerald-700 flex items-center gap-1">View <ArrowRight className="w-3 h-3" /></span>
            </div>
          </Link>
        ))}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <h2 className="px-4 pt-4 text-lg font-bold text-slate-900">By farmer account</h2>
        <table className="w-full text-sm text-left mt-2">
          <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
            <tr>
              <th className="px-4 py-2">Phone</th>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Farm</th>
              <th className="px-4 py-2">Animals</th>
              <th className="px-4 py-2">Watch</th>
              <th className="px-4 py-2">Critical</th>
              <th className="px-4 py-2">Active alerts</th>
            </tr>
          </thead>
          <tbody>
            {data.by_farmer.length === 0 && (
              <tr>
                <td colSpan="7" className="px-4 py-4 text-slate-500">No farms yet.</td>
              </tr>
            )}
            {data.by_farmer.map((f, i) => (
              <tr key={i} className="border-t border-slate-100">
                <td className="px-4 py-2 font-mono">{f.phone ? '+' + f.phone.replace(/^\+/, '') : '-'}</td>
                <td className="px-4 py-2">{f.name || '-'}</td>
                <td className="px-4 py-2">{f.farm}</td>
                <td className="px-4 py-2 font-semibold">{f.animals}</td>
                <td className="px-4 py-2">{f.watch}</td>
                <td className="px-4 py-2">{f.critical}</td>
                <td className="px-4 py-2">{f.active_alerts}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Latest active alerts</h2>
          <Link to="/alerts" className="text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1">
            Open Alert Center <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        {data.recent_alerts.length === 0 ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-center text-emerald-800 text-sm">No active alerts. All animals are within normal ranges.</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {data.recent_alerts.map((a) => (
              <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className={'px-2 py-0.5 rounded-full text-xs font-semibold ' + (SEV_CLASS[a.severity] || '')}>{a.severity}</span>
                  <span className="text-xs text-slate-500">{new Date(a.created_at).toLocaleTimeString()}</span>
                </div>
                <p className="mt-2 font-semibold text-slate-900">{a.title}</p>
                <p className="text-sm text-slate-600 mt-1">{a.message}</p>
                <p className="text-xs text-slate-500 mt-2 font-mono">{(a.phone ? '+' + a.phone.replace(/^\+/, '') : '-') + (a.tag_id ? '  ' + a.tag_id : '')}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="text-[11px] text-slate-400 text-center pt-2">Simulated demo data and rule-based risk scores. This is not a veterinary diagnosis.</p>
    </div>
  )
}

export default function Dashboard() {
  return (
    <AdminGate>
      <DashboardInner />
    </AdminGate>
  )
}
