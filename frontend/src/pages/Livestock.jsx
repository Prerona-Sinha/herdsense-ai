import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PawPrint, RefreshCw } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../auth/AuthContext.jsx'

const SPECIES_LABEL = { cattle: 'Cattle', buffalo: 'Buffalo', goat: 'Goat', sheep: 'Sheep', poultry: 'Poultry' }
const STATUS_CLASS = {
  healthy: 'bg-emerald-100 text-emerald-700',
  watch: 'bg-amber-100 text-amber-700',
  critical: 'bg-red-100 text-red-700',
}
const READING_COLUMNS = 'animal_id,body_temp_c,heart_rate_bpm,activity_index,feeding_minutes,resting_minutes,ambient_temp_c,humidity_pct,air_quality_ppm,scenario_label,recorded_at'

export default function Livestock() {
  const { session, profile, loading, profileLoading } = useAuth()
  const [data, setData] = useState({ profiles: [], farms: [], animals: [], devices: [], readings: [] })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [updated, setUpdated] = useState(null)
  const [farmerFilter, setFarmerFilter] = useState('all')
  const [speciesFilter, setSpeciesFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const isAdmin = profile?.role === 'admin'

  const load = useCallback(async () => {
    if (!supabase || !isAdmin) return
    setBusy(true)
    setError('')
    await supabase.rpc('simulate_tick')
    const [p, f, a, d, r] = await Promise.all([
      supabase.from('profiles').select('id,phone,full_name'),
      supabase.from('farms').select('id,name,owner_id'),
      supabase.from('animals').select('id,farm_id,tag_id,species,status,created_at').order('tag_id').limit(1000),
      supabase.from('virtual_devices').select('id,animal_id,device_code,status').limit(1000),
      supabase.from('sensor_readings').select(READING_COLUMNS).order('recorded_at', { ascending: false }).limit(1000),
    ])
    const err = p.error || f.error || a.error || d.error || r.error
    if (err) setError(err.message)
    else {
      setData({ profiles: p.data, farms: f.data, animals: a.data, devices: d.data, readings: r.data })
      setUpdated(new Date())
    }
    setBusy(false)
  }, [isAdmin])

  useEffect(() => {
    load()
    if (!isAdmin) return undefined
    const id = setInterval(load, 10000)
    return () => clearInterval(id)
  }, [load, isAdmin])

  const latest = useMemo(() => {
    const m = {}
    data.readings.forEach((r) => {
      if (!(r.animal_id in m)) m[r.animal_id] = r
    })
    return m
  }, [data.readings])

  const deviceByAnimal = useMemo(() => Object.fromEntries(data.devices.map((d) => [d.animal_id, d])), [data.devices])
  const profileById = useMemo(() => Object.fromEntries(data.profiles.map((p) => [p.id, p])), [data.profiles])

  const groups = useMemo(() => {
    return data.farms
      .map((farm) => {
        const owner = profileById[farm.owner_id]
        const all = data.animals.filter((a) => a.farm_id === farm.id)
        const counts = {}
        all.forEach((a) => {
          counts[a.species] = (counts[a.species] || 0) + 1
        })
        const shown = all.filter((a) => (speciesFilter === 'all' || a.species === speciesFilter) && (statusFilter === 'all' || a.status === statusFilter))
        return { farm, owner, all, counts, shown }
      })
      .filter((g) => g.all.length > 0 && (farmerFilter === 'all' || g.farm.id === farmerFilter) && g.shown.length > 0)
  }, [data, profileById, farmerFilter, speciesFilter, statusFilter])

  const totals = useMemo(
    () => ({
      animals: data.animals.length,
      sensors: data.devices.length,
      unhealthy: data.animals.filter((a) => a.status !== 'healthy').length,
    }),
    [data]
  )

  if (loading || profileLoading) return <p className="text-slate-500">Loading...</p>
  if (!supabase) return <p className="text-slate-600">Supabase is not configured.</p>
  if (!session || !isAdmin) {
    return (
      <div className="max-w-xl rounded-2xl bg-white border border-slate-200 p-6">
        <h2 className="text-xl font-bold text-slate-900">Admin login required</h2>
        <p className="mt-2 text-slate-600">Log in with the admin phone number on the farmer screen, then open this page again.</p>
        <Link to="/" className="inline-block mt-4 px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold">Go to login</Link>
      </div>
    )
  }

  const selectClass = 'px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700'
  const val = (x, unit) => (x === null || x === undefined ? '-' : x + (unit || ''))

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <PawPrint className="w-7 h-7 text-emerald-600" />
            Livestock by farmer account
          </h1>
          <p className="mt-1 text-slate-500">Every animal a farmer registered, with its own virtual device and the latest value of every sensor.</p>
        </div>
        <div className="flex items-center gap-3 text-sm text-slate-500">
          {updated && <span>Updated {updated.toLocaleTimeString()}</span>}
          <button type="button" onClick={load} disabled={busy} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-medium disabled:opacity-60">
            <RefreshCw className={'w-4 h-4 ' + (busy ? 'animate-spin' : '')} />
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 p-3">{error}</div>}

      <div className="grid grid-cols-3 gap-4">
        {[
          ['Animals', totals.animals],
          ['Virtual devices', totals.sensors],
          ['Need attention', totals.unhealthy],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-white border border-slate-200 p-5">
            <p className="text-xs font-semibold text-slate-500 uppercase">{label}</p>
            <p className="text-3xl font-bold text-slate-900 mt-1">{value}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-3 flex-wrap">
        <select value={farmerFilter} onChange={(e) => setFarmerFilter(e.target.value)} className={selectClass}>
          <option value="all">All farmers</option>
          {data.farms.map((f) => (
            <option key={f.id} value={f.id}>
              {(profileById[f.owner_id]?.phone || 'unknown') + ' - ' + f.name}
            </option>
          ))}
        </select>
        <select value={speciesFilter} onChange={(e) => setSpeciesFilter(e.target.value)} className={selectClass}>
          <option value="all">All species</option>
          {Object.entries(SPECIES_LABEL).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectClass}>
          <option value="all">Any status</option>
          <option value="healthy">Healthy</option>
          <option value="watch">Watch</option>
          <option value="critical">Critical</option>
        </select>
      </div>

      {groups.length === 0 && <p className="text-slate-500">No animals match. Register animals from the farmer dialpad first.</p>}

      {groups.map(({ farm, owner, all, counts, shown }) => (
        <div key={farm.id} className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <p className="font-bold text-slate-900">{owner?.full_name || farm.name}</p>
              <p className="text-sm font-mono text-slate-500">{owner?.phone ? '+' + owner.phone.replace(/^\+/, '') : '-'}</p>
            </div>
            <div className="flex gap-2 flex-wrap text-sm">
              {Object.entries(counts).map(([sp, n]) => (
                <span key={sp} className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-semibold">
                  {SPECIES_LABEL[sp] || sp}: {n}
                </span>
              ))}
              <span className="px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 font-semibold">Total: {all.length}</span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left whitespace-nowrap">
              <thead className="text-slate-500 uppercase text-xs">
                <tr>
                  <th className="px-3 py-2">Tag</th>
                  <th className="px-3 py-2">Species</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Device</th>
                  <th className="px-3 py-2">Body temp</th>
                  <th className="px-3 py-2">Heart rate</th>
                  <th className="px-3 py-2">Activity</th>
                  <th className="px-3 py-2">Feeding min</th>
                  <th className="px-3 py-2">Resting min</th>
                  <th className="px-3 py-2">Ambient</th>
                  <th className="px-3 py-2">Humidity</th>
                  <th className="px-3 py-2">Air quality</th>
                  <th className="px-3 py-2">Scenario</th>
                  <th className="px-3 py-2">Updated</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((a) => {
                  const r = latest[a.id] || {}
                  const d = deviceByAnimal[a.id]
                  return (
                    <tr key={a.id} className="border-t border-slate-100">
                      <td className="px-3 py-2 font-mono">{a.tag_id}</td>
                      <td className="px-3 py-2">{SPECIES_LABEL[a.species] || a.species}</td>
                      <td className="px-3 py-2"><span className={'px-2 py-0.5 rounded-full font-semibold ' + (STATUS_CLASS[a.status] || '')}>{a.status}</span></td>
                      <td className="px-3 py-2 font-mono text-slate-500">{d ? d.device_code : 'none'}</td>
                      <td className="px-3 py-2">{val(r.body_temp_c, ' C')}</td>
                      <td className="px-3 py-2">{val(r.heart_rate_bpm, ' bpm')}</td>
                      <td className="px-3 py-2">{val(r.activity_index)}</td>
                      <td className="px-3 py-2">{val(r.feeding_minutes)}</td>
                      <td className="px-3 py-2">{val(r.resting_minutes)}</td>
                      <td className="px-3 py-2">{val(r.ambient_temp_c, ' C')}</td>
                      <td className="px-3 py-2">{val(r.humidity_pct, '%')}</td>
                      <td className="px-3 py-2">{val(r.air_quality_ppm, ' ppm')}</td>
                      <td className="px-3 py-2">{val(r.scenario_label)}</td>
                      <td className="px-3 py-2 text-slate-500">{r.recorded_at ? new Date(r.recorded_at).toLocaleTimeString() : '-'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  )
}
