import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'
import ScreenShell from './ScreenShell.jsx'
import PhoneEntry from './PhoneEntry.jsx'
import { listMembers, addMember } from '../../farmer/farmApi.js'
import { tf } from '../../farmer/i18nFarm.js'
import { ta } from '../../farmer/i18nAnimals.js'
import { t } from '../../farmer/i18n.js'

export default function FarmMembers({ onExit }) {
  const { lang } = useAuth()
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [mode, setMode] = useState('list')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    try {
      setMembers(await listMembers())
      setError(false)
    } catch (e) {
      console.error('Load members failed', e)
      setError(true)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const roleName = (r) => tf(lang, 'role_' + r)
  const lastDigits = (p) => (p || '').slice(-4).split('').join(' ')

  async function submit() {
    if (phone.length !== 10) {
      setErr(t(lang, 'err_bad_phone'))
      return
    }
    setBusy(true)
    setErr('')
    try {
      const r = await addMember(phone)
      if (r === 'ok') {
        setNote(tf(lang, 'fm_added'))
        setPhone('')
        setMode('list')
        await load()
      } else {
        setErr(tf(lang, 'fm_err_' + r))
      }
    } catch (e) {
      console.error('Add member failed', e)
      setErr(tf(lang, 'err_load'))
    }
    setBusy(false)
  }

  const onKey = (k) => {
    if (busy) return
    if (mode === 'list') {
      if (k === '1') {
        setMode('enter')
        setPhone('')
        setNote('')
        setErr('')
      }
      return
    }
    setErr('')
    if (k === 'DEL') setPhone((p) => p.slice(0, -1))
    else if (k === 'OK') submit()
    else if (/^[0-9]$/.test(k)) setPhone((p) => (p.length < 10 ? p + k : p))
  }

  const exit = () => {
    if (mode === 'enter') {
      setMode('list')
      setErr('')
    } else onExit()
  }

  let text = tf(lang, 'fm_title')
  let speech = ''
  if (mode === 'enter') {
    text = tf(lang, 'fm_enter')
  } else if (loading) text = tf(lang, 'loading')
  else if (error) text = tf(lang, 'err_load')
  else {
    speech = [
      tf(lang, 'fm_intro', { n: members.length }),
      ...members.map((m) => tf(lang, 'fm_item', { last: lastDigits(m.phone), role: roleName(m.member_role) })),
      tf(lang, 'fm_add_hint'),
      tf(lang, 'hash_menu'),
    ].join(' ')
  }

  return (
    <ScreenShell text={text} speech={speech || text} onKey={onKey} onExit={exit} disabled={busy}>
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
      {mode === 'list' && !loading && !error && (
        <div className='grid gap-3 mt-1'>
          {members.map((m) => (
            <div key={m.member_id + m.farm_name} className='rounded-2xl bg-white/15 border border-white/25 p-4 flex items-center justify-between text-xl font-bold'>
              <span>... {(m.phone || '').slice(-4)}</span>
              <span className='text-emerald-200'>{roleName(m.member_role)}</span>
            </div>
          ))}
          <button type='button' onClick={() => onKey('1')} className='h-14 rounded-2xl bg-emerald-500 font-bold text-lg'>
            1 - {tf(lang, 'fm_add_hint')}
          </button>
        </div>
      )}
      {mode === 'enter' && <PhoneEntry value={phone} onDelete={() => onKey('DEL')} onOk={() => onKey('OK')} busy={busy} okLabel={ta(lang, 'add_save')} />}
    </ScreenShell>
  )
}
