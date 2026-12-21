import { useCallback, useEffect, useState } from 'react'
import { Bot, Eye, RefreshCw, ShieldCheck, Zap, Brain, Send } from 'lucide-react'
import AdminGate from '../components/AdminGate.jsx'
import { supabase } from '../lib/supabase.js'

const SPECIES_LABEL = { cattle: 'Cattle', buffalo: 'Buffalo', goat: 'Goat', sheep: 'Sheep', poultry: 'Poultry' }
const ACTION_LABEL = {
  flag_herd_event: 'Flagged a possible herd outbreak',
  call_vet: 'Proposed: call the vet (needs the farmer to approve)',
  escalate_alert: 'Escalated a critical alert nobody had acknowledged',
  auto_resolve_alert: 'Closed an alert after the animal recovered',
}
const STATUS_CLASS = {
  executed: 'bg-emerald-100 text-emerald-700',
  proposed: 'bg-amber-100 text-amber-700',
  rejected: 'bg-slate-100 text-slate-700',
  failed: 'bg-red-100 text-red-700',
  confirmed: 'bg-sky-100 text-sky-700',
}

function Step({ icon: Icon, title, text }) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-4">
      <div className="flex items-center gap-2 font-bold text-slate-900">
        <Icon className="w-5 h-5 text-emerald-600" />
        {title}
      </div>
      <p className="text-sm text-slate-600 mt-2">{text}</p>
    </div>
  )
}

function AgentInner() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [updated, setUpdated] = useState(null)

  const load = useCallback(async () => {
    setBusy(true)
    await supabase.rpc('simulate_tick')
    const { data: d, error: e } = await supabase.rpc('admin_agent_log')
    if (e) setError(e.message + ' (run supabase/migrations/0007_monitoring_agent.sql if you have not yet)')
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

  async function outbreak() {
    setNote('')
    const { data: n, error: e } = await supabase.rpc('demo_inject_outbreak', { p_species: null })
    if (e) setError(e.message)
    else setNote(n > 0 ? n + ' animals of one species were made unwell. The agent should flag the outbreak within about a minute.' : 'Needs a farm with at least 3 animals of one species.')
    load()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <Bot className="w-7 h-7 text-emerald-600" />
            Monitoring Agent
          </h1>
          <p className="mt-1 text-slate-500">An automatic agent that watches every farm, decides what matters, acts within safe limits and records every decision.</p>
        </div>
        <div className="flex items-center gap-3 text-sm text-slate-500 flex-wrap">
          {updated && <span>Updated {updated.toLocaleTimeString()}</span>}
          <button type="button" onClick={outbreak} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-medium">
            <Zap className="w-4 h-4" />
            Simulate an outbreak
          </button>
          <button type="button" onClick={load} disabled={busy} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-medium disabled:opacity-60">
            <RefreshCw className={'w-4 h-4 ' + (busy ? 'animate-spin' : '')} />
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 p-3">{error}</div>}
      {note && <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 p-3">{note}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <Step icon={Eye} title="1. Perceive" text="Reads the latest values from every animal's virtual sensors and the current health status of every farm." />
        <Step icon={Brain} title="2. Reason" text="Looks across the whole herd: if at least 30 percent of one species (and at least 2 animals) are unwell together, it treats that as a possible outbreak, not separate cases." />
        <Step icon={Send} title="3. Act" text="Creates a herd alert in Bengali, Hindi and English, escalates critical alerts that nobody acknowledged for 5 minutes, and closes old watch alerts once the animal recovers." />
        <Step icon={ShieldCheck} title="4. Stay safe" text="It never diagnoses or prescribes. Calling a vet is only proposed and waits for the farmer's approval. Every decision is logged below." />
      </div>

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 max-w-xl">
            <div className="rounded-2xl bg-white border border-slate-200 p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase">Agent actions (24h)</p>
              <p className="text-3xl font-bold text-slate-900 mt-1">{data.actions_24h}</p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase">Waiting for approval</p>
              <p className="text-3xl font-bold text-slate-900 mt-1">{data.pending_approvals}</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
            <h2 className="px-4 pt-4 text-lg font-bold text-slate-900">Herd events detected</h2>
            <table className="w-full text-sm text-left mt-2">
              <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                <tr>
                  <th className="px-4 py-2">Time</th>
                  <th className="px-4 py-2">Farmer</th>
                  <th className="px-4 py-2">Species</th>
                  <th className="px-4 py-2">Unwell</th>
                </tr>
              </thead>
              <tbody>
                {data.herd_events.length === 0 && (
                  <tr>
                    <td colSpan="4" className="px-4 py-4 text-slate-500">None yet. Press Simulate an outbreak to test.</td>
                  </tr>
                )}
                {data.herd_events.map((h) => (
                  <tr key={h.id} className="border-t border-slate-100">
                    <td className="px-4 py-2 text-slate-500">{new Date(h.created_at).toLocaleString()}</td>
                    <td className="px-4 py-2 font-mono">{h.phone ? '+' + h.phone.replace(/^\+/, '') : '-'}</td>
                    <td className="px-4 py-2">{SPECIES_LABEL[h.species] || h.species}</td>
                    <td className="px-4 py-2 font-semibold">{h.affected} of {h.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
            <h2 className="px-4 pt-4 text-lg font-bold text-slate-900">Decision log</h2>
            <table className="w-full text-sm text-left mt-2">
              <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                <tr>
                  <th className="px-4 py-2">Time</th>
                  <th className="px-4 py-2">Farmer</th>
                  <th className="px-4 py-2">What the agent did</th>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2">Note</th>
                </tr>
              </thead>
              <tbody>
                {data.actions.length === 0 && (
                  <tr>
                    <td colSpan="5" className="px-4 py-4 text-slate-500">No decisions yet.</td>
                  </tr>
                )}
                {data.actions.map((a) => (
                  <tr key={a.id} className="border-t border-slate-100 align-top">
                    <td className="px-4 py-2 text-slate-500">{new Date(a.created_at).toLocaleString()}</td>
                    <td className="px-4 py-2 font-mono">{a.phone ? '+' + a.phone.replace(/^\+/, '') : '-'}</td>
                    <td className="px-4 py-2">{ACTION_LABEL[a.action] || a.action}</td>
                    <td className="px-4 py-2">
                      <span className={'px-2 py-0.5 rounded-full font-semibold ' + (STATUS_CLASS[a.status] || '')}>{a.status}</span>
                      {a.needs_confirmation && <span className="ml-2 text-xs text-slate-500">needs approval</span>}
                    </td>
                    <td className="px-4 py-2 text-slate-600">{(a.result && a.result.summary) || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

export default function AgentActivity() {
  return (
    <AdminGate>
      <AgentInner />
    </AdminGate>
  )
}
