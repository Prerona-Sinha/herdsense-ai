import { useState } from 'react'
import { AlertTriangle, Phone, Save } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext.jsx'
import ScreenShell from './ScreenShell.jsx'
import PhoneEntry from './PhoneEntry.jsx'
import { requestEmergency, saveVetPhone } from '../../farmer/farmApi.js'
import { tf } from '../../farmer/i18nFarm.js'
import { t } from '../../farmer/i18n.js'
import { speak } from '../../farmer/speech.js'

export default function EmergencyVet({ onExit }) {
  const { lang, session, profile, refreshProfile } = useAuth()
  const [mode, setMode] = useState('main')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const vet = (profile && profile.onboarding_state && profile.onboarding_state.vet_phone) || ''

  function say(msg) {
    setNote(msg)
    speak(msg, lang)
  }

  async function sendAlert() {
    setBusy(true)
    setErr('')
    try {
      await requestEmergency()
      say(tf(lang, 'ev_sent'))
    } catch (e) {
      console.error('Emergency alert failed', e)
      setErr(t(lang, 'err_generic'))
    }
    setBusy(false)
  }

  function callVet() {
    if (!vet) {
      say(tf(lang, 'ev_no_vet'))
      return
    }
    say(tf(lang, 'ev_calling'))
    window.location.href = 'tel:+91' + vet
  }

  async function saveVet() {
    if (phone.length !== 10) {
      setErr(t(lang, 'err_bad_phone'))
      return
    }
    setBusy(true)
    setErr('')
    try {
      await saveVetPhone(session.user.id, profile && profile.onboarding_state, phone)
      await refreshProfile()
      setPhone('')
      setMode('main')
      say(tf(lang, 'ev_saved'))
    } catch (e) {
      console.error('Save vet failed', e)
      setErr(t(lang, 'err_generic'))
    }
    setBusy(false)
  }

  const onKey = (k) => {
    if (busy) return
    if (mode === 'main') {
      if (k === '1') sendAlert()
      else if (k === '2') callVet()
      else if (k === '3') {
        setMode('enter')
        setPhone('')
        setNote('')
        setErr('')
      }
      return
    }
    setErr('')
    if (k === 'DEL') setPhone((p) => p.slice(0, -1))
    else if (k === 'OK') saveVet()
    else if (/^[0-9]$/.test(k)) setPhone((p) => (p.length < 10 ? p + k : p))
  }

  const exit = () => {
    if (mode === 'enter') {
      setMode('main')
      setErr('')
    } else onExit()
  }

  const text = mode === 'enter' ? tf(lang, 'ev_enter_vet') : tf(lang, 'ev_title')
  const speech = mode === 'enter' ? text : tf(lang, 'ev_intro')
  const big = 'h-16 rounded-2xl border text-lg font-bold flex items-center gap-3 px-5 disabled:opacity-60'

  return (
    <ScreenShell text={text} speech={speech} onKey={onKey} onExit={exit} disabled={busy}>
      {note && (
        <p role='status' className='rounded-xl bg-emerald-500/25 border border-emerald-300/50 p-3'>
          {note}
        </p>
      )}
      {err && (
        <div role='alert' className='rounded-xl bg-red-500/25 border border-red-300/50 p-3 text-base'>
          {err}
        </div>
      )}
      {mode === 'main' && (
        <div className='grid gap-3 mt-1'>
          <button type='button' disabled={busy} onClick={() => onKey('1')} className={big + ' bg-red-500/40 border-red-300/60'}>
            <AlertTriangle className='w-6 h-6' />
            1 - {tf(lang, 'ev_btn_alert')}
          </button>
          <button type='button' disabled={busy} onClick={() => onKey('2')} className={big + ' bg-white/15 border-white/25'}>
            <Phone className='w-6 h-6' />
            2 - {tf(lang, 'ev_btn_call')} {vet ? '(' + vet + ')' : ''}
          </button>
          <button type='button' disabled={busy} onClick={() => onKey('3')} className={big + ' bg-white/15 border-white/25'}>
            <Save className='w-6 h-6' />
            3 - {tf(lang, 'ev_btn_save')}
          </button>
        </div>
      )}
      {mode === 'enter' && <PhoneEntry value={phone} onDelete={() => onKey('DEL')} onOk={() => onKey('OK')} busy={busy} okLabel={tf(lang, 'ev_btn_save')} />}
    </ScreenShell>
  )
}
