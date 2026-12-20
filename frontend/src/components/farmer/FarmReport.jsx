import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'
import ScreenShell from './ScreenShell.jsx'
import { reportData, runTick } from '../../farmer/farmApi.js'
import { ta } from '../../farmer/i18nAnimals.js'
import { tf } from '../../farmer/i18nFarm.js'

export default function FarmReport({ onExit }) {
  const { lang, session } = useAuth()
  const [rep, setRep] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const userId = session?.user?.id

  const load = useCallback(async () => {
    if (!userId) return
    try {
      await runTick()
      setRep(await reportData(24))
      setError(false)
    } catch (e) {
      console.error('Report failed', e)
      setError(true)
    }
    setLoading(false)
  }, [userId])

  useEffect(() => {
    load()
  }, [load])

  const species = (rep && rep.species) || []
  const total = species.reduce((s, x) => s + (x.total || 0), 0)

  let text = tf(lang, 'rp_title')
  let speech = ''
  if (loading) text = tf(lang, 'loading')
  else if (error) text = tf(lang, 'err_load')
  else if (total === 0) text = tf(lang, 'no_animals')
  else {
    const parts = species.map((x) =>
      x.avg_temp === null || x.avg_temp === undefined
        ? tf(lang, 'rp_species_nt', { species: ta(lang, 'sp_' + x.species), n: x.total })
        : tf(lang, 'rp_species', { species: ta(lang, 'sp_' + x.species), n: x.total, t: x.avg_temp })
    )
    speech = [
      tf(lang, 'rp_intro'),
      tf(lang, 'rp_total', { n: total }),
      ...parts,
      tf(lang, 'rp_alerts', { c: rep.alerts_critical, w: rep.alerts_watch }),
      tf(lang, 'rp_readings', { r: rep.readings }),
      tf(lang, 'hash_menu'),
    ].join(' ')
  }

  return (
    <ScreenShell text={text} speech={speech || text} onExit={onExit}>
      {!loading && !error && total > 0 && (
        <div className='grid gap-3 mt-1'>
          <p className='text-base text-emerald-100'>{tf(lang, 'rp_intro')}</p>
          {species.map((x) => (
            <div key={x.species} className='rounded-2xl bg-white/15 border border-white/25 p-4 flex flex-col gap-1'>
              <div className='flex items-center justify-between text-2xl font-bold'>
                <span>{ta(lang, 'sp_' + x.species)}</span>
                <span>{x.total}</span>
              </div>
              <div className='text-base'>
                {tf(lang, 'st_watch')}: {x.watch} / {tf(lang, 'st_critical')}: {x.critical}
              </div>
              {x.avg_temp !== null && x.avg_temp !== undefined && (
                <div className='text-base text-emerald-100'>
                  {tf(lang, 'hc_temp')}: {x.avg_temp} C
                </div>
              )}
            </div>
          ))}
          <div className='rounded-2xl bg-emerald-500/30 border border-emerald-300/50 p-4 text-lg'>
            {tf(lang, 'rp_alerts', { c: rep.alerts_critical, w: rep.alerts_watch })}
            <br />
            {tf(lang, 'rp_readings', { r: rep.readings })}
          </div>
        </div>
      )}
    </ScreenShell>
  )
}
