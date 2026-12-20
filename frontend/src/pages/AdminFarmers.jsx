import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw, Users } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../auth/AuthContext.jsx'

const SPECIES_LABEL = { cattle: 'Cattle', buffalo: 'Buffalo', goat: 'Goat', sheep: 'Sheep', poultry: 'Poultry' }
const LANG_LABEL = { bn: 'Bengali', hi: 'Hindi', en: 'English' }

export default function AdminFarmers() {
  const { session, profile, loading, profileLoading } = useAuth()
  const [data, setData] = useState({ profiles: [], farms: [], animals: [] })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [updated, setUpdated] = useState(null)
  const isAdmin = profile?.role === 'admin'

  const load = useCallback(async () => {
    if (!supabase || !isAdmin) return
    setBusy(true)
    setError('')
    const [p, f, a] = await Promise.all([
      supabase.from('profiles').select('id,phone,full_name,preferred_language,role,created_at').order('created_at', { ascending: false }),
      supabase.from('farms').select('id,name,owner_id,created_at'),
      supabase.from('animals').select('id,farm_id,tag_id,species,flock_size,tracking_mode,created_at').order('created_at', { ascending: false }),
    ])
    const err = p.error || f.error || a.error
    if (err) setError(err.message)
    else {
      setData({ profiles: p.data, farms: f.data, animals: a.data })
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
      return { ...p, farms, animals, bySpecies, total }
    })
  }, [data])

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
          <p className="mt-1 text-slate-500">Every farmer who signed up by phone, with their farm and animals.</p>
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase">Accounts</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">{data.profiles.length}</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase">Farms</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">{data.farms.length}</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase">Animals and birds</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">{farmers.reduce((s, f) => s + f.total, 0)}</p>
        </div>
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
              <th className="px-4 py-3">Joined</th>
            </tr>
          </thead>
          <tbody>
            {farmers.length === 0 && (
              <tr>
                <td colSpan="7" className="px-4 py-6 text-slate-500">No accounts yet.</td>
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
                <td className="px-4 py-3 text-slate-500">{new Date(f.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
