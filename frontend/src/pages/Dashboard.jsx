import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Clock, RefreshCw, Zap } from 'lucide-react'
import AdminGate from '../components/AdminGate.jsx'
import { supabase } from '../lib/supabase.js'
import { Count, Gauge, InfoDot, KpiTile, Land, MiniBars, MiniRing, RiskBars, Spark, SpeciesHeat, STATUS, StatusDonut, num, pct } from '../components/overview/parts.jsx'

const SPECIES_LABEL = { cattle: 'Cattle', buffalo: 'Buffalo', goat: 'Goat', sheep: 'Sheep', poultry: 'Poultry' }
const SEV = { critical: { dot: '#e11d48', bg: '#fde4e8', fg: '#9f1239' }, watch: { dot: '#f59e0b', bg: '#fdf0d3', fg: '#92400e' }, info: { dot: '#64748b', bg: '#e8edf2', fg: '#334155' } }
const phoneOf = (p) => (p ? '+' + p.replace(/^\+/, '') : '-')

/** The trend can have many small steps; fold it into at most 24 bars. */
function bucketize(trend, max = 24) {
  const pts = trend.map((t) => ({ at: new Date(t.hour), value: Number(t.avg_risk) || 0 }))
  const size = Math.max(1, Math.ceil(pts.length / max))
  const out = []
  for (let i = 0; i < pts.length; i += size) {
    const g = pts.slice(i, i + size)
    out.push({
      label: g[0].at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      value: g.reduce((s, x) => s + x.value, 0) / g.length,
    })
  }
  return out
}

function TileLink({ to, children }) {
  return (
    <Link to={to} className="inline-flex w-full items-center gap-1.5 border-t border-dashed pt-2.5 text-left text-[12.5px] font-semibold underline underline-offset-[3px] max-sm:text-xs" style={{ borderColor: 'rgba(20,32,42,.2)', textDecorationColor: 'rgba(20,32,42,.25)', color: 'rgba(20,32,42,.8)' }}>
      {children}
    </Link>
  )
}

function Head({ title, tip, right }) {
  return (
    <header className="mb-3.5 flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1">
      <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">{title} {tip ? <InfoDot text={tip} /> : null}</h2>
      {right ? <div className="ml-auto">{right}</div> : null}
    </header>
  )
}

function Overview({ data, error, note, busy, updated, onRefresh, onInject }) {
  const total = data.total_animals
  const species = data.species
  const healthyShare = total ? data.healthy / total : 0
  const risk = total ? species.reduce((s, x) => s + Number(x.avg_risk) * x.total, 0) / Math.max(1, species.reduce((s, x) => s + x.total, 0)) : 0
  const score = total ? Math.max(0, Math.min(100, Math.round(100 - risk))) : 0
  const anomalyPct = data.predictions_24h > 0 ? (data.anomalies_24h / data.predictions_24h) * 100 : 0
  const bars = bucketize(data.trend)
  const trendValues = data.trend.map((t) => Number(t.avg_risk) || 0)
  const note1 =
    !total ? ['No animals yet', 'Add animals from a farmer account and their health will show up here.']
    : score >= 80 ? ['Herd in good shape', data.healthy + ' of ' + total + ' animals are healthy. Risk scores are low across species.']
    : score >= 60 ? ['Some animals need a look', data.watch + ' on watch and ' + data.critical + ' critical. Check the Alert Center.']
    : ['Needs attention now', data.critical + ' animals are critical and ' + data.watch + ' are on watch. Open the Alert Center.']
  const donut = STATUS.map((s) => ({ label: s.label, value: data[s.key], color: s.color }))

  return (
    <div className="flex flex-col gap-4">
      <motion.div className="flex flex-wrap items-center justify-between gap-3" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <div className="min-w-0">
          <h1 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.025em] lg:text-[34px]">Farm Health Overview</h1>
          <p className="ov-muted mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
            <span>Live data from every farmer account: animals, virtual sensors and alerts.</span>
            {updated && <span className="ov-faint inline-flex items-center gap-1.5 text-[12.5px]"><Clock size={14} aria-hidden="true" />Updated {updated.toLocaleTimeString()}</span>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex h-[34px] items-center gap-[7px] rounded-full pl-3 pr-[13px] text-[13.5px] font-semibold" style={{ background: '#a7e1ca', color: '#14202a' }} title="Animals being monitored right now">
            <span className="ov-ping relative h-[7px] w-[7px] rounded-full bg-current" aria-hidden="true" />
            <Count value={total} duration={1} /> <span className="font-medium">monitored</span>
          </div>
          <button type="button" onClick={onInject} className="ov-btn"><Zap size={16} aria-hidden="true" />Simulate a problem</button>
          <button type="button" onClick={onRefresh} disabled={busy} className="ov-btn ov-btn-ink"><RefreshCw size={16} className={busy ? 'animate-spin' : ''} aria-hidden="true" />Refresh</button>
        </div>
      </motion.div>

      {error && <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-red-700">{error}</div>}
      {note && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">{note}</div>}

      <div className="grid grid-cols-12 gap-4 max-sm:gap-3">
        <section aria-label="Key figures" className="col-span-12 grid grid-cols-2 gap-4 max-sm:gap-2.5 xl:grid-cols-4">
          <KpiTile i={0} tone="sky" label="Animals monitored" tip="Every animal registered across all farmer accounts." value={total} format={num} chip={data.farmers + ' farmers'} foot={data.devices + ' devices'} footLink={<TileLink to="/livestock">See livestock</TileLink>}>
            <MiniBars values={species.map((s) => s.total)} />
          </KpiTile>
          <KpiTile i={1} tone="mint" label="Healthy animals" tip="Animals whose latest status is healthy." value={data.healthy} format={num} chip={pct(healthyShare * 100) + ' of herd'} foot={data.watch + ' watch'} footLink={<TileLink to="/livestock">See livestock</TileLink>}>
            <MiniRing share={healthyShare} />
          </KpiTile>
          <KpiTile i={2} tone="lemon" label="Active alerts" tip="Alerts that nobody has resolved yet." value={data.active_alerts} format={num} chip={data.critical_alerts + ' critical'} foot="need attention" footLink={<TileLink to="/alerts">Open Alert Center</TileLink>}>
            <MiniBars values={[data.watch, data.critical, data.active_alerts, data.critical_alerts]} />
          </KpiTile>
          <KpiTile i={3} tone="coral" label="24h anomaly rate" tip="Share of AI predictions in the last 24 hours that were flagged as unusual." value={anomalyPct} format={(n) => pct(n, 1)} chip={num(data.anomalies_24h) + ' flagged'} foot={num(data.readings_24h) + ' readings'} footLink={<TileLink to="/models">See AI models</TileLink>}>
            <Spark values={trendValues.slice(-8)} />
          </KpiTile>
        </section>

        <Land i={1} className="ov-dark col-span-12 flex flex-col p-5 max-sm:p-4 lg:col-span-4" label="Herd health score">
          <header className="mb-3.5 flex min-h-8 items-center"><h2 className="flex items-center gap-1.5 text-[15px] font-semibold">Herd health score <span style={{ color: 'rgba(243,247,248,.7)' }}><InfoDot text="100 minus the average risk score over the last hour, weighted by the number of animals in each species." /></span></h2></header>
          <Gauge score={score} />
          <div className="mt-4 grid gap-1" aria-live="polite">
            <h3 className="text-sm font-semibold">{note1[0]}</h3>
            <p className="text-[12.5px]" style={{ color: 'rgba(243,247,248,.78)' }}>{note1[1]}</p>
          </div>
          <Link to="/alerts" className="mt-auto inline-flex items-center gap-1.5 self-start pt-3.5 text-[12.5px] font-semibold underline underline-offset-[3px]" style={{ textDecorationColor: 'rgba(243,247,248,.3)' }}>
            Open Alert Center <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </Land>

        <Land i={2} className="ov-pane col-span-12 p-5 max-sm:p-4 lg:col-span-8" label="24-hour risk trend">
          <Head title="24-hour risk trend" tip="Average risk score (0 to 100) across all farms. Lower is better." right={<span className="ov-faint text-[12.5px]">Latest {bars.length ? bars[bars.length - 1].value.toFixed(1) : '-'}</span>} />
          <RiskBars points={bars} />
        </Land>

        <Land i={3} className="ov-pane col-span-12 p-5 max-sm:p-4 lg:col-span-7" label="Health by species">
          <Head title="Health by species" tip="How many animals of each species are healthy, on watch or critical." />
          <SpeciesHeat species={species} labels={SPECIES_LABEL} />
        </Land>

        <Land i={4} className="ov-pane col-span-12 p-5 max-sm:p-4 lg:col-span-5" label="Herd status">
          <Head title="Herd status" tip="Share of all animals in each health status." />
          <StatusDonut parts={donut} total={total} />
        </Land>

        <section aria-label="Species" className="col-span-12 grid grid-cols-2 gap-4 max-sm:gap-2.5 md:grid-cols-3 xl:grid-cols-5">
          {species.map((s, i) => (
            <motion.div key={s.species} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.5 + i * 0.06 }} whileHover={{ y: -3 }}>
              <Link to="/livestock" className="ov-pane block p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">{SPECIES_LABEL[s.species] || s.species}</h3>
                  <span className="ov-chip" title="Average risk score, last hour" style={{ background: 'rgba(20,32,42,.07)' }}>risk {Number(s.avg_risk).toFixed(0)}</span>
                </div>
                <div className="mt-3 flex h-2 overflow-hidden rounded-full" style={{ background: 'rgba(20,32,42,.07)' }} aria-hidden="true">
                  {STATUS.map((st) => <span key={st.key} style={{ width: (s.total ? (s[st.key] / s.total) * 100 : 0) + '%', background: st.color }} />)}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-dashed pt-2.5 text-xs" style={{ borderColor: 'rgba(20,32,42,.16)' }}>
                  <span className="ov-muted">{s.total} animals</span>
                  <span className="flex items-center gap-1 font-semibold">View <ArrowRight className="h-3 w-3" aria-hidden="true" /></span>
                </div>
              </Link>
            </motion.div>
          ))}
        </section>

        <Land i={5} className="ov-pane col-span-12 overflow-hidden" label="By farmer account">
          <h2 className="px-5 pt-5 text-[15px] font-semibold max-sm:px-4">By farmer account</h2>
          <div className="overflow-x-auto">
            <table className="mt-3 w-full border-collapse text-left text-[13.5px]">
              <thead>
                <tr className="ov-muted text-xs" style={{ background: 'rgba(255,255,255,.55)' }}>
                  {['Phone', 'Name', 'Farm', 'Animals', 'Watch', 'Critical', 'Active alerts'].map((h, i) => (
                    <th key={h} scope="col" className={'whitespace-nowrap border-b py-2.5 font-semibold ' + (i === 0 ? 'pl-5 pr-3.5 max-sm:pl-4' : 'px-3.5')} style={{ borderColor: 'rgba(20,32,42,.09)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.by_farmer.length === 0 && (
                  <tr><td colSpan="7" className="ov-muted px-5 py-6">No farms yet.</td></tr>
                )}
                {data.by_farmer.map((f, i) => (
                  <motion.tr key={i} className="border-b last:border-b-0 hover:bg-white/50" style={{ borderColor: 'rgba(20,32,42,.09)' }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.5 + Math.min(i, 10) * 0.035 }}>
                    <td className="h-[48px] whitespace-nowrap py-1.5 pl-5 pr-3.5 font-mono max-sm:pl-4">{phoneOf(f.phone)}</td>
                    <td className="whitespace-nowrap px-3.5 py-1.5">{f.name || '-'}</td>
                    <td className="whitespace-nowrap px-3.5 py-1.5">{f.farm}</td>
                    <td className="px-3.5 py-1.5 font-semibold">{f.animals}</td>
                    <td className="px-3.5 py-1.5">{f.watch}</td>
                    <td className="px-3.5 py-1.5">{f.critical}</td>
                    <td className="px-3.5 py-1.5">{f.active_alerts}</td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </Land>

        <Land i={6} className="col-span-12" label="Latest active alerts">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Latest active alerts</h2>
            <Link to="/alerts" className="flex items-center gap-1.5 text-[12.5px] font-semibold underline underline-offset-[3px]" style={{ textDecorationColor: 'rgba(20,32,42,.25)' }}>
              Open Alert Center <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {data.recent_alerts.length === 0 ? (
            <div className="ov-tile ov-mint p-6 text-center text-sm font-medium">No active alerts. All animals are within normal ranges.</div>
          ) : (
            <div className="grid grid-cols-1 gap-4 max-sm:gap-3 lg:grid-cols-2">
              {data.recent_alerts.map((a, i) => {
                const sv = SEV[a.severity] || SEV.info
                return (
                  <motion.div key={a.id} className="ov-pane p-4" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.55 + i * 0.05 }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: sv.bg, color: sv.fg }}>
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: sv.dot }} aria-hidden="true" />{a.severity}
                      </span>
                      <span className="ov-faint text-xs">{new Date(a.created_at).toLocaleTimeString()}</span>
                    </div>
                    <p className="mt-2 font-semibold">{a.title}</p>
                    <p className="ov-muted mt-1 text-sm">{a.message}</p>
                    <p className="ov-faint mt-2 font-mono text-xs">{phoneOf(a.phone) + (a.tag_id ? '  ' + a.tag_id : '')}</p>
                  </motion.div>
                )
              })}
            </div>
          )}
        </Land>
      </div>

      <p className="ov-faint pt-1 text-center text-[11px]">Simulated demo data and rule-based risk scores. This is not a veterinary diagnosis.</p>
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
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800">{error}</div>
    ) : (
      <p className="ov-muted">Loading overview...</p>
    )
  }

  return <Overview data={data} error={error} note={note} busy={busy} updated={updated} onRefresh={load} onInject={injectDemo} />
}

export default function Dashboard() {
  return (
    <AdminGate>
      <DashboardInner />
    </AdminGate>
  )
}
