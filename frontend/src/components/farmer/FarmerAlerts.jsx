import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'
import ScreenShell from './ScreenShell.jsx'
import { getFarmIds, listActiveAlerts, ackAlerts, runTick } from '../../farmer/farmApi.js'
import { tf } from '../../farmer/i18nFarm.js'

export default function FarmerAlerts({ onExit }) {
  const { lang, session } = useAuth()
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [note, setNote] = useState('')
  const userId = session?.user?.id

  const refresh = useCallback(async () => {
    if (!userId) return
    try {
      await runTick()
      const ids = await getFarmIds(userId)
      setAlerts(await listActiveAlerts(ids))
      setError(false)
    } catch (e) {
      console.error('Load alerts failed', e)
      setError(true)
    }
    setLoading(false)
  }, [userId])

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 20000)
    return () => clearInterval(id)
  }, [refresh])

  const messageOf = (a) => (a.message_i18n && a.message_i18n[lang]) || a.message

  let text = tf(lang, 'al_title')
  let speech = ''
  if (loading) text = tf(lang, 'loading')
  else if (error) text = tf(lang, 'err_load')
  else if (alerts.length === 0) {
    text = tf(lang, 'al_none')
    speech = tf(lang, 'al_none') + ' ' + tf(lang, 'hash_menu')
  } else {
    speech = [tf(lang, 'al_count', { n: alerts.length }), ...alerts.map(messageOf), tf(lang, 'al_ack_hint'), tf(lang, 'hash_menu')].join(' ')
  }

  const onKey = useCallback(
    async (k) => {
      if (k !== '1' || alerts.length === 0) return
      try {
        await ackAlerts(alerts.map((a) => a.id))
        setAlerts([])
        setNote(tf(lang, 'al_seen'))
      } catch (e) {
        console.error('Acknowledge failed', e)
        setNote(tf(lang, 'err_load'))
      }
    },
    [alerts, lang]
  )

  return (
    <ScreenShell text={text} speech={speech || text} onKey={onKey} onExit={onExit}>
      {note && (
        <p role='status' className='rounded-xl bg-emerald-500/25 border border-emerald-300/50 p-3'>
          {note}
        </p>
      )}
      {!loading && !error && alerts.length > 0 && (
        <div className='grid gap-3 mt-1'>
          {alerts.map((a) => (
            <div
              key={a.id}
              className={'rounded-2xl border p-4 text-lg ' + (a.severity === 'critical' ? 'bg-red-500/30 border-red-300/60' : 'bg-amber-500/30 border-amber-300/60')}
            >
              {messageOf(a)}
            </div>
          ))}
          <button type='button' onClick={() => onKey('1')} className='h-14 rounded-2xl bg-emerald-500 font-bold text-lg'>
            1 - {tf(lang, 'al_mark')}
          </button>
        </div>
      )}
    </ScreenShell>
  )
}
