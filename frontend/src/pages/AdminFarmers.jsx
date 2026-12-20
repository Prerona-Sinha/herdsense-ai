import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw, Users, Zap } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../auth/AuthContext.jsx'

const SPECIES_LABEL = { cattle: 'Cattle', buffalo: 'Buffalo', goat: 'Goat', sheep: 'Sheep', poultry: 'Poultry' }
const LANG_LABEL = { bn: 'Bengali', hi: 'Hindi', en: 'English' }
const SEV_CLASS = { critical: 'bg-red-100 text-red-700', watch: 'bg-amber-100 text-amber-700', info: 'bg-slate-100 text-slate-700' }

export default function AdminFarmers() {
  const { session, profile, loading, profileLoading } = useAuth()
  const [data, setData] = useState({ profiles: [], farms: [], animals: [], alerts: [], readings: [], readingCount: 0 })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [updated, setUpdated] = useState(null)
  const isAdmin = profile?.role === 'admin'

  const load = useCallback(async () => {
    if (!supabase || !isAdmin) return
    setBusy(true)
    setError('')
    await supabase.rpc('simulate_tick')
    const [p, f, a, al, rd, rc] = await Promise.all([
      supabase.from('profiles').select('id,phone,full_name,preferred_language,role,created_at').order('created_at', { ascending: false }),
      supabase.from('farms').select('id,name,owner_id,created_at'),
      supabase.from('animals').select('id,farm_id,tag_id,species,flock_size,status,tracking_mode,created_at').order('created_at', { ascending: false }),
      supabase.from('alerts').select('id,farm_id,animal_id,severity,title,status,created_at').order('created_at', { ascending: false }).limit(15),
      supabase.from('sensor_readings').select('id,animal_id,recorded_at,body_temp_c,activity_index,scenario_label').order('recorded_at', { ascending: false }).limit(10),
      supabase.from('sensor_readings').select('id', { count: 'exact', head: true }),
    ])
    const err = p.error || f.error || a.error || al.error || rd.error || rc.error
    if (err) setError(err.message)
    else {
      setData({ profiles: p.data, farms: f.data, animals: a.data, alerts: al.data, readings: rd.data, readingCount: rc.count || 0 })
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

  async function injectDemo() {
    setNote('')
    const { data: n, error: e } = await supabase.rpc('demo_inject_anomaly', { p_species: null })
    if (e) setError(e.message)
    else setNote(n > 0 ? 'Demo problem started on a random animal. Alerts appear within a minute.' : 'No animals to test yet.')
    load()
  }

  const farmsById = useMemo(() => Object.fromEntries(data.farms.map((f) => [f.id, f])), [data.farms])
  const animalsById = useMemo(() => Object.fromEntries(data.animals.map((a) => [a.id, a])), [data.animals])

  const farmers = useMemo(() => {
    return data.profiles.map((p) => {
      const farms = data.farms.filter((f) => f.owner_id === p.id)
      const farmIds = new Set(farms.map((f) => f.id))
      const animals = data.animals.filter((a) => farmIds.has(a.farm_id))
      const bySpecies = {}
      animals.forEach((a) => {
        bySpecies[a.species] = (bySpecies[a.species] || 0) + (a.flock_size || 1)
      })
      const total = Object.values(bySpecies).reduce((s, n) => s + n, 0)
      const unhealthy = animals.filter((a) => a.status !== 'healthy').length
      return { ...p, farms, animals, bySpecies, total, unhealthy }
    })
  }, [data])

  const activeAlerts = data.alerts.filter((a) => a.status === 'active').length

  if (loading || profileLoading) return <p className="text-slate-500">Loading...</p>

  if (!supabase) {
    return <p className="text-slate-600">Supabase is not configured. Add the URL and publishable key to frontend/.env and restart the frontend.</p>
  }

  if (!session) {
    return (
      <div className="max-w-xl rounded-2xl bg-white border border-slate-200 p-6">
        <h2 className="text-xl font-bold text-slate-900">Sign in as admin</h2>
        <p className="mt-2 text-slate-600">Log in with your admin phone number on the farmer screen, then open this page again.</p>
        <Link to="/" className="inline-block mt-4 px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold">Go to login</Link>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="max-w-2xl rounded-2xl bg-white border border-slate-200 p-6">
        <h2 className="text-xl font-bold text-slate-900">This account is not an admin</h2>
        <p className="mt-2 text-slate-600">Run this once in the Supabase SQL Editor, using your own admin phone number, then log in again:</p>
        <pre className="mt-3 p-3 rounded-xl bg-slate-900 text-emerald-200 text-sm overflow-x-auto">{"update public.profiles set role = 'admin' where phone like '%YOUR10DIGITNUMBER';"}</pre>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <Users className="w-7 h-7 text-emerald-600" />
            Farmers
          </h1>
          <p className="mt-1 text-slate-500">Every farmer who signed up by phone, with their farm, animals, virtual sensors and alerts.</p>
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

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          ['Accounts', data.profiles.length],
          ['Farms', data.farms.length],
          ['Animals and birds', farmers.reduce((s, f) => s + f.total, 0)],
          ['Sensor readings', data.readingCount],
          ['Active alerts (recent)', activeAlerts],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-white border border-slate-200 p-5">
            <p className="text-xs font-semibold text-slate-500 uppercase">{label}</p>
            <p className="text-3xl font-bold text-slate-900 mt-1">{value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
            <tr>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Language</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Farm</th>
              <th className="px-4 py-3">Animals</th>
              <th className="px-4 py-3">Needs attention</th>
              <th className="px-4 py-3">Joined</th>
            </tr>
          </thead>
          <tbody>
            {farmers.length === 0 && (
              <tr>
                <td colSpan="8" className="px-4 py-6 text-slate-500">No accounts yet.</td>
              </tr>
            )}
            {farmers.map((f) => (
              <tr key={f.id} className="border-t border-slate-100 align-top">
                <td className="px-4 py-3 font-mono">{f.phone ? '+' + f.phone.replace(/^\+/, '') : '-'}</td>
                <td className="px-4 py-3">{f.full_name || '-'}</td>
                <td className="px-4 py-3">{LANG_LABEL[f.preferred_language] || f.preferred_language}</td>
                <td className="px-4 py-3">{f.role}</td>
                <td className="px-4 py-3">{f.farms.length ? f.farms.map((x) => x.name).join(', ') : '-'}</td>
                <td className="px-4 py-3">
                  {f.total === 0 ? (
                    '-'
                  ) : (
                    <div className="space-y-0.5">
                      {Object.entries(f.bySpecies).map(([sp, n]) => (
                        <div key={sp}>
                          {SPECIES_LABEL[sp] || sp}: <span className="font-semibold">{n}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3">{f.unhealthy > 0 ? <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold">{f.unhealthy}</span> : '-'}</td>
                <td className="px-4 py-3 text-slate-500">{new Date(f.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
          <h2 className="px-4 pt-4 text-lg font-bold text-slate-900">Recent alerts</h2>
          <table className="w-full text-sm text-left mt-2">
            <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
              <tr>
                <th className="px-4 py-2">Time</th>
                <th className="px-4 py-2">Level</th>
                <th className="px-4 py-2">Farm</th>
                <th className="px-4 py-2">Alert</th>
                <th className="px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.alerts.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-4 py-4 text-slate-500">No alerts yet.</td>
                </tr>
              )}
              {data.alerts.map((a) => (
                <tr key={a.id} className="border-t border-slate-100">
                  <td className="px-4 py-2 text-slate-500">{new Date(a.created_at).toLocaleTimeString()}</td>
                  <td className="px-4 py-2"><span className={'px-2 py-0.5 rounded-full font-semibold ' + (SEV_CLASS[a.severity] || '')}>{a.severity}</span></td>
                  <td className="px-4 py-2">{farmsById[a.farm_id]?.name || '-'}</td>
                  <td className="px-4 py-2">{a.title}</td>
                  <td className="px-4 py-2">{a.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
          <h2 className="px-4 pt-4 text-lg font-bold text-slate-900">Latest virtual sensor readings</h2>
          <table className="w-full text-sm text-left mt-2">
            <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
              <tr>
                <th className="px-4 py-2">Time</th>
                <th className="px-4 py-2">Animal</th>
                <th className="px-4 py-2">Body temp</th>
                <th className="px-4 py-2">Activity</th>
                <th className="px-4 py-2">Scenario</th>
              </tr>
            </thead>
            <tbody>
              {data.readings.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-4 py-4 text-slate-500">No readings yet. Register animals as a farmer first.</td>
                </tr>
              )}
              {data.readings.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="px-4 py-2 text-slate-500">{new Date(r.recorded_at).toLocaleTimeString()}</td>
                  <td className="px-4 py-2">{SPECIES_LABEL[animalsById[r.animal_id]?.species] || '-'}</td>
                  <td className="px-4 py-2">{r.body_temp_c} C</td>
                  <td className="px-4 py-2">{r.activity_index}</td>
                  <td className="px-4 py-2">{r.scenario_label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
