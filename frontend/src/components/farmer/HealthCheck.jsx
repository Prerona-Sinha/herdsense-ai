import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'
import ScreenShell from './ScreenShell.jsx'
import { listAnimals, latestTemps, runTick, demoInject } from '../../farmer/farmApi.js'
import { ta } from '../../farmer/i18nAnimals.js'
import { tf } from '../../farmer/i18nFarm.js'

export default function HealthCheck({ onExit }) {
  const { lang, session } = useAuth()
  const [animals, setAnimals] = useState([])
  const [temps, setTemps] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [note, setNote] = useState('')
  const userId = session?.user?.id

  const refresh = useCallback(
    async (tick) => {
      if (!userId) return
      try {
        if (tick) await runTick()
        const rows = await listAnimals(userId)
        setAnimals(rows)
        setTemps(await latestTemps(rows.map((r) => r.id)))
        setError(false)
      } catch (e) {
        console.error('Health check failed', e)
        setError(true)
      }
      setLoading(false)
    },
    [userId]
  )

  useEffect(() => {
    refresh(true)
    const id = setInterval(() => refresh(true), 30000)
    return () => clearInterval(id)
  }, [refresh])

  const groups = useMemo(() => {
    const g = {}
    animals.forEach((a) => {
      const x = g[a.species] || (g[a.species] = { n: 0, watch: 0, critical: 0, tsum: 0, tcount: 0 })
      const n = a.flock_size || 1
      x.n += n
      if (a.status === 'watch') x.watch += n
      if (a.status === 'critical') x.critical += n
      if (temps[a.id] !== undefined) {
        x.tsum += temps[a.id]
        x.tcount += 1
      }
    })
    return g
  }, [animals, temps])

  const entries = Object.entries(groups)

  let text = tf(lang, 'hc_title')
  let speech = ''
  if (loading) text = tf(lang, 'loading')
  else if (error) text = tf(lang, 'err_load')
  else if (entries.length === 0) text = tf(lang, 'no_animals')
  else {
    const parts = entries.map(([sp, x]) => {
      const name = ta(lang, 'sp_' + sp)
      return x.watch + x.critical === 0
        ? tf(lang, 'hc_all_ok', { species: name, n: x.n })
        : tf(lang, 'hc_some', { species: name, n: x.n, w: x.watch, c: x.critical })
    })
    speech = [tf(lang, 'hc_title'), ...parts, tf(lang, 'hc_demo_hint'), tf(lang, 'hash_menu')].join(' ')
  }

  const onKey = useCallback(
    async (k) => {
      if (k !== '1' || animals.length === 0) return
      try {
        const n = await demoInject()
        setNote(n > 0 ? tf(lang, 'hc_demo_done') : tf(lang, 'no_animals'))
        await refresh(false)
      } catch (e) {
        console.error('Demo problem failed', e)
        setNote(tf(lang, 'err_load'))
      }
    },
    [animals.length, lang, refresh]
  )

  return (
    <ScreenShell text={text} speech={speech || text} onKey={onKey} onExit={onExit}>
      {note && (
        <p role='status' className='rounded-xl bg-amber-500/25 border border-amber-300/50 p-3'>
          {note}
        </p>
      )}
      {!loading && !error && entries.length > 0 && (
        <div className='grid gap-3 mt-1'>
          {entries.map(([sp, x]) => {
            const cls =
              x.critical > 0
                ? 'bg-red-500/30 border-red-300/60'
                : x.watch > 0
                  ? 'bg-amber-500/30 border-amber-300/60'
                  : 'bg-white/15 border-white/25'
            const avg = x.tcount ? (x.tsum / x.tcount).toFixed(1) : null
            return (
              <div key={sp} className={'rounded-2xl border p-4 flex flex-col gap-1 ' + cls}>
                <div className='flex items-center justify-between text-2xl font-bold'>
                  <span>{ta(lang, 'sp_' + sp)}</span>
                  <span>{x.n}</span>
                </div>
                <div className='text-base'>
                  {tf(lang, 'st_healthy')}: {x.n - x.watch - x.critical} / {tf(lang, 'st_watch')}: {x.watch} / {tf(lang, 'st_critical')}: {x.critical}
                </div>
                {avg && (
                  <div className='text-base text-emerald-100'>
                    {tf(lang, 'hc_temp')}: {avg} C
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </ScreenShell>
  )
}
