import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'
import ScreenShell from './ScreenShell.jsx'
import { getFarmIds, listActiveAlerts, ackAlerts, runTick } from '../../farmer/farmApi.js'
import { agentFeed, agentRespond } from '../../farmer/agentApi.js'
import { tf } from '../../farmer/i18nFarm.js'
import { tg } from '../../farmer/i18nAgent.js'
import { speak } from '../../farmer/speech.js'

export default function FarmerAlerts({ onExit }) {
  const { lang, session, profile } = useAuth()
  const [alerts, setAlerts] = useState([])
  const [proposals, setProposals] = useState([])
  const [updates, setUpdates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [note, setNote] = useState('')
  const userId = session?.user?.id
  const vet = (profile && profile.onboarding_state && profile.onboarding_state.vet_phone) || ''

  const refresh = useCallback(async () => {
    if (!userId) return
    try {
      await runTick()
      const ids = await getFarmIds(userId)
      setAlerts(await listActiveAlerts(ids))
      try {
        const feed = await agentFeed()
        setProposals(feed.proposals || [])
        setUpdates(feed.updates || [])
      } catch (e) {
        console.warn('Agent feed unavailable', e)
      }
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
  else {
    const parts = []
    if (alerts.length > 0) parts.push(tf(lang, 'al_count', { n: alerts.length }), ...alerts.map(messageOf), tf(lang, 'al_ack_hint'))
    if (proposals.length > 0) parts.push(tg(lang, 'ag_propose'), tg(lang, 'ag_keys'))
    if (alerts.length === 0 && proposals.length === 0) {
      text = tf(lang, 'al_none')
      parts.push(tf(lang, 'al_none'))
    }
    parts.push(tf(lang, 'hash_menu'))
    speech = parts.join(' ')
  }

  const onKey = useCallback(
    async (k) => {
      try {
        if (k === '1' && alerts.length > 0) {
          await ackAlerts(alerts.map((a) => a.id))
          setAlerts([])
          setNote(tf(lang, 'al_seen'))
        } else if ((k === '2' || k === '3') && proposals.length > 0) {
          const approve = k === '2'
          await agentRespond(proposals.map((p) => p.id), approve)
          setProposals([])
          const msg = !approve ? tg(lang, 'ag_done_no') : vet ? tg(lang, 'ag_done_yes') : tg(lang, 'ag_done_novet')
          setNote(msg)
          speak(msg, lang)
          if (approve && vet) window.location.href = 'tel:+91' + vet
        }
      } catch (e) {
        console.error('Alert action failed', e)
        setNote(tf(lang, 'err_load'))
      }
    },
    [alerts, proposals, lang, vet]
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
      {!loading && !error && proposals.length > 0 && (
        <div className='grid gap-3 mt-1 rounded-2xl border border-amber-300/60 bg-amber-500/20 p-4'>
          <p className='text-lg font-semibold'>{tg(lang, 'ag_propose')}</p>
          <button type='button' onClick={() => onKey('2')} className='h-14 rounded-2xl bg-emerald-500 font-bold text-lg'>
            2 - {tg(lang, 'ag_btn_yes')}
          </button>
          <button type='button' onClick={() => onKey('3')} className='h-14 rounded-2xl bg-white/15 border border-white/25 font-bold text-lg'>
            3 - {tg(lang, 'ag_btn_no')}
          </button>
        </div>
      )}
      {!loading && !error && updates.length > 0 && (
        <div className='grid gap-2 mt-1'>
          <p className='text-sm font-semibold text-emerald-100'>{tg(lang, 'ag_updates_title')}</p>
          {updates.map((u) => (
            <div key={u.id} className='rounded-xl bg-white/10 border border-white/20 p-3 text-base'>
              {tg(lang, 'ag_a_' + u.action)}
              <span className='block text-xs text-emerald-100/80 mt-1'>{new Date(u.created_at).toLocaleTimeString()}</span>
            </div>
          ))}
        </div>
      )}
    </ScreenShell>
  )
}
