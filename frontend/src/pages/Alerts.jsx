import { useCallback, useEffect, useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import AdminGate from '../components/AdminGate.jsx'
import { supabase } from '../lib/supabase.js'

const SPECIES_LABEL = { cattle: 'Cattle', buffalo: 'Buffalo', goat: 'Goat', sheep: 'Sheep', poultry: 'Poultry' }
const SEV_CLASS = { critical: 'bg-red-100 text-red-700', watch: 'bg-amber-100 text-amber-700', info: 'bg-slate-100 text-slate-700' }

function AlertsInner() {
  const [statusFilter, setStatusFilter] = useState('active')
  const [severityFilter, setSeverityFilter] = useState('all')
  const [speciesFilter, setSpeciesFilter] = useState('all')
  const [farmerFilter, setFarmerFilter] = useState('all')
  const [data, setData] = useState({ alerts: [], farms: [], profiles: [], animals: [] })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    setBusy(true)
    await supabase.rpc('simulate_tick')
    const [al, f, p, an] = await Promise.all([
      supabase.from('alerts').select('id,farm_id,animal_id,severity,title,message,recommended_action,status,created_at').order('created_at', { ascending: false }).limit(300),
      supabase.from('farms').select('id,name,owner_id'),
      supabase.from('profiles').select('id,phone,full_name'),
      supabase.from('animals').select('id,tag_id,species').limit(1000),
    ])
    const err = al.error || f.error || p.error || an.error
    if (err) setError(err.message)
    else {
      setError('')
      setData({ alerts: al.data, farms: f.data, profiles: p.data, animals: an.data })
      setLoaded(true)
    }
    setBusy(false)
  }, [])

  useEffect(() => {
    load()
    const id = setInterval(load, 10000)
    return () => clearInterval(id)
  }, [load])

  const farmsById = useMemo(() => Object.fromEntries(data.farms.map((f) => [f.id, f])), [data.farms])
  const profilesById = useMemo(() => Object.fromEntries(data.profiles.map((p) => [p.id, p])), [data.profiles])
  const animalsById = useMemo(() => Object.fromEntries(data.animals.map((a) => [a.id, a])), [data.animals])

  const rows = data.alerts.filter((a) => {
    const animal = animalsById[a.animal_id]
    return (
      (statusFilter === 'all' || a.status === statusFilter) &&
      (severityFilter === 'all' || a.severity === severityFilter) &&
      (speciesFilter === 'all' || (animal && animal.species === speciesFilter)) &&
      (farmerFilter === 'all' || a.farm_id === farmerFilter)
    )
  })

  async function setStatus(id, status) {
    const patch = { status }
    if (status === 'resolved') patch.resolved_at = new Date().toISOString()
    const { error: e } = await supabase.from('alerts').update(patch).eq('id', id)
    if (e) setError(e.message)
    else load()
  }

  const selectClass = 'rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-700 bg-white'

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Alert Center</h1>
          <p className="text-sm text-slate-500 mt-1">Alerts from every farmer account. Acknowledge checks and resolve incidents.</p>
        </div>
        <button type="button" onClick={load} disabled={busy} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-medium disabled:opacity-60">
          <RefreshCw className={'w-4 h-4 ' + (busy ? 'animate-spin' : '')} />
          Refresh
        </button>
      </div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 p-3">{error}</div>}

      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap gap-2">
        <select value={farmerFilter} onChange={(e) => setFarmerFilter(e.target.value)} className={selectClass}>
          <option value="all">All farmers</option>
          {data.farms.map((f) => (
            <option key={f.id} value={f.id}>{(profilesById[f.owner_id]?.phone || 'unknown') + ' - ' + f.name}</option>
          ))}
        </select>
        <select value={speciesFilter} onChange={(e) => setSpeciesFilter(e.target.value)} className={selectClass}>
          <option value="all">All species</option>
          {Object.entries(SPECIES_LABEL).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectClass}>
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="resolved">Resolved</option>
        </select>
        <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className={selectClass}>
          <option value="all">All severities</option>
          <option value="critical">Critical</option>
          <option value="watch">Watch</option>
        </select>
      </div>

      {!loaded ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-400">Loading alerts...</div>
      ) : rows.length === 0 ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-8 text-center text-sm text-emerald-800">No alerts match the selected filters.</div>
      ) : (
        <div className="space-y-3">
          {rows.map((a) => {
            const farm = farmsById[a.farm_id]
            const owner = farm ? profilesById[farm.owner_id] : null
            const animal = animalsById[a.animal_id]
            return (
              <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className={'px-2 py-0.5 rounded-full text-xs font-semibold ' + (SEV_CLASS[a.severity] || '')}>{a.severity}</span>
                    <span className="text-xs font-semibold text-slate-500 uppercase">{a.status}</span>
                  </div>
                  <span className="text-xs text-slate-500">{new Date(a.created_at).toLocaleString()}</span>
                </div>
                <p className="mt-2 font-semibold text-slate-900">{a.title}</p>
                <p className="text-sm text-slate-600 mt-1">{a.message}</p>
                {a.recommended_action && <p className="text-sm text-emerald-800 mt-2">Action: {a.recommended_action}</p>}
                <p className="text-xs text-slate-500 mt-2 font-mono">
                  {(owner?.phone ? '+' + owner.phone.replace(/^\+/, '') : '-') + (farm ? '  ' + farm.name : '') + (animal ? '  ' + animal.tag_id + ' (' + (SPECIES_LABEL[animal.species] || animal.species) + ')' : '')}
                </p>
                {a.status !== 'resolved' && (
                  <div className="mt-3 flex gap-2">
                    {a.status === 'active' && (
                      <button type="button" onClick={() => setStatus(a.id, 'acknowledged')} className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm font-medium">
                        Acknowledge
                      </button>
                    )}
                    <button type="button" onClick={() => setStatus(a.id, 'resolved')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-medium">
                      Resolve
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function Alerts() {
  return (
    <AdminGate>
      <AlertsInner />
    </AdminGate>
  )
}
