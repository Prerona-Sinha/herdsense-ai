import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Check, Delete, Volume2 } from 'lucide-react'
import Dialpad from '../../components/farmer/Dialpad.jsx'
import FarmerLayout from '../../components/farmer/FarmerLayout.jsx'
import { useAuth } from '../../auth/AuthContext.jsx'
import { LANGUAGES, t } from '../../farmer/i18n.js'
import { speak } from '../../farmer/speech.js'

export default function Welcome() {
  const { lang, setLang, session, sendOtp, verifyOtp, configured } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [step, setStep] = useState('lang')
  const [mode, setMode] = useState('login')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(configured ? '' : 'not_configured')
  const [cooldown, setCooldown] = useState(0)
  const interacted = useRef(false)

  const items = useMemo(() => {
    if (step === 'lang') return LANGUAGES.map((l) => ({ lang: l.code, text: t(l.code, 'lang_prompt') }))
    const key = step === 'choice' ? 'auth_choice' : step === 'phone' ? 'enter_phone' : 'enter_otp'
    return [{ lang, text: t(lang, key) }]
  }, [step, lang])

  const say = useCallback(() => {
    items.forEach((it, i) => speak(it.text, it.lang, i > 0))
  }, [items])

  useEffect(() => {
    if (interacted.current) say()
  }, [say])

  useEffect(() => {
    if (interacted.current && error) speak(t(lang, 'err_' + error), lang)
  }, [error, lang])

  useEffect(() => {
    if (session) navigate(location.state?.from?.pathname || '/farmer', { replace: true })
  }, [session, navigate, location.state])

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  async function submitPhone() {
    if (phone.length !== 10) {
      setError('bad_phone')
      return
    }
    setBusy(true)
    setError('')
    const res = await sendOtp('+91' + phone, mode === 'signup')
    setBusy(false)
    if (res.code) {
      setError(res.code)
      return
    }
    setStep('otp')
    setCode('')
    setCooldown(30)
  }

  async function submitCode(value) {
    if (value.length !== 6) {
      setError('otp_invalid')
      return
    }
    setBusy(true)
    setError('')
    const res = await verifyOtp('+91' + phone, value)
    setBusy(false)
    if (res.code) {
      setError(res.code)
      setCode('')
    }
  }

  async function resend() {
    if (cooldown > 0 || busy) return
    setBusy(true)
    setError('')
    const res = await sendOtp('+91' + phone, mode === 'signup')
    setBusy(false)
    if (res.code) setError(res.code)
    else setCooldown(30)
  }

  function goBack() {
    setError('')
    if (step === 'otp') {
      setStep('phone')
      setCode('')
    } else if (step === 'phone') {
      setStep('choice')
      setPhone('')
    } else if (step === 'choice') {
      setStep('lang')
    }
  }

  function handleKey(k) {
    interacted.current = true
    if (busy) return
    if (k === '*') {
      say()
      return
    }
    if (k === '#') {
      goBack()
      return
    }
    setError('')
    if (step === 'lang') {
      const l = LANGUAGES.find((x) => x.key === k)
      if (l) {
        setLang(l.code)
        setStep('choice')
      }
      return
    }
    if (step === 'choice') {
      if (k === '1' || k === '2') {
        setMode(k === '1' ? 'login' : 'signup')
        setStep('phone')
      }
      return
    }
    if (step === 'phone') {
      if (k === 'DEL') setPhone((p) => p.slice(0, -1))
      else if (k === 'OK') submitPhone()
      else if (/^[0-9]$/.test(k)) setPhone((p) => (p.length < 10 ? p + k : p))
      return
    }
    if (step === 'otp') {
      if (k === 'DEL') setCode((c) => c.slice(0, -1))
      else if (k === 'OK') submitCode(code)
      else if (/^[0-9]$/.test(k) && code.length < 6) {
        const next = code + k
        setCode(next)
        if (next.length === 6) submitCode(next)
      }
    }
  }

  const captions = { '*': t(lang, 'repeat'), '#': t(lang, 'back') }
  const entering = step === 'phone' || step === 'otp'

  return (
    <FarmerLayout
      right={
        <button
          type='button'
          onClick={() => {
            interacted.current = true
            say()
          }}
          className='flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500 text-white font-semibold'
        >
          <Volume2 className='w-5 h-5' />
          {step === 'lang' ? 'Listen' : t(lang, 'hear')}
        </button>
      }
    >
      <motion.div
        key={step}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className='rounded-3xl bg-white/10 border border-white/20 backdrop-blur p-5 flex flex-col gap-3'
      >
        {items.map((it) => (
          <p key={it.lang} className='text-xl leading-snug font-semibold'>
            {it.text}
          </p>
        ))}

        {step === 'lang' && (
          <div className='grid gap-3 mt-2'>
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type='button'
                onClick={() => handleKey(l.key)}
                className='h-16 rounded-2xl bg-white/15 border border-white/25 text-2xl font-bold flex items-center gap-4 px-5'
              >
                <span className='w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center'>{l.key}</span>
                {l.name}
              </button>
            ))}
          </div>
        )}

        {step === 'choice' && (
          <div className='grid gap-3 mt-2'>
            <button type='button' onClick={() => handleKey('1')} className='h-16 rounded-2xl bg-white/15 border border-white/25 text-2xl font-bold flex items-center gap-4 px-5'>
              <span className='w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center'>1</span>
              {t(lang, 'login')}
            </button>
            <button type='button' onClick={() => handleKey('2')} className='h-16 rounded-2xl bg-white/15 border border-white/25 text-2xl font-bold flex items-center gap-4 px-5'>
              <span className='w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center'>2</span>
              {t(lang, 'signup')}
            </button>
          </div>
        )}

        {step === 'phone' && (
          <div className='text-3xl font-mono tracking-widest text-center py-3 rounded-2xl bg-black/30'>
            +91 {phone || '__________'}
          </div>
        )}

        {step === 'otp' && (
          <div className='flex justify-center gap-2 py-2'>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className='w-11 h-14 rounded-xl bg-black/30 flex items-center justify-center text-2xl font-bold'>
                {code[i] || ''}
              </div>
            ))}
          </div>
        )}

        {error && (
          <div role='alert' className='rounded-xl bg-red-500/25 border border-red-300/50 p-3 text-base'>
            {t(lang, 'err_' + error)}
          </div>
        )}
      </motion.div>

      {entering && (
        <div className='grid grid-cols-3 gap-3'>
          <button type='button' onClick={goBack} className='h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center gap-2 font-semibold'>
            <ArrowLeft className='w-5 h-5' />
            {t(lang, 'back')}
          </button>
          <button type='button' onClick={() => handleKey('DEL')} className='h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center gap-2 font-semibold'>
            <Delete className='w-5 h-5' />
            {t(lang, 'delete')}
          </button>
          <button
            type='button'
            disabled={busy}
            onClick={() => handleKey('OK')}
            className='h-14 rounded-2xl bg-emerald-500 flex items-center justify-center gap-2 font-bold disabled:opacity-60'
          >
            <Check className='w-5 h-5' />
            {step === 'phone' ? t(lang, 'send_code') : t(lang, 'verify')}
          </button>
        </div>
      )}

      {step === 'otp' && (
        <button type='button' disabled={cooldown > 0 || busy} onClick={resend} className='text-emerald-200 underline disabled:opacity-50'>
          {t(lang, 'resend')}{cooldown > 0 ? ' (' + cooldown + ')' : ''}
        </button>
      )}

      <Dialpad onKey={handleKey} captions={captions} disabled={busy} />
    </FarmerLayout>
  )
}
