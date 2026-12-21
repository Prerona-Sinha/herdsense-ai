import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, Check, Delete, Volume2 } from 'lucide-react'
import Dialpad from './Dialpad.jsx'
import { useAuth } from '../../auth/AuthContext.jsx'
import { SPECIES, addFlock } from '../../farmer/farmData.js'
import { ta } from '../../farmer/i18nAnimals.js'
import { t } from '../../farmer/i18n.js'
import { speak } from '../../farmer/speech.js'

export default function AddAnimal({ onExit }) {
  const { lang, session } = useAuth()
  const [step, setStep] = useState('species')
  const [species, setSpecies] = useState('')
  const [count, setCount] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const speciesName = species ? ta(lang, 'sp_' + species) : ''
  const prompt =
    step === 'species'
      ? ta(lang, 'add_species_prompt')
      : step === 'count'
        ? ta(lang, 'add_count_prompt', { species: speciesName })
        : step === 'confirm'
          ? ta(lang, 'add_confirm', { species: speciesName, n: count })
          : ta(lang, 'add_saved', { species: speciesName, n: count })

  const say = useCallback(() => speak(prompt, lang), [prompt, lang])

  useEffect(() => {
    say()
  }, [say])

  useEffect(() => {
    if (error) speak(ta(lang, 'err_' + error), lang)
  }, [error, lang])

  const save = useCallback(async () => {
    if (!session?.user?.id) {
      setError('save_failed')
      return
    }
    setBusy(true)
    setError('')
    try {
      await addFlock({ userId: session.user.id, species, count: Number(count) })
      setStep('done')
    } catch (e) {
      console.error('Add animal failed', e)
      setError('save_failed')
    }
    setBusy(false)
  }, [session, species, count])

  const handleKey = useCallback(
    (k) => {
      if (busy) return
      if (k === '*') {
        say()
        return
      }
      setError('')
      if (k === '#') {
        if (step === 'species' || step === 'done') onExit()
        else if (step === 'count') setStep('species')
        else if (step === 'confirm') setStep('count')
        return
      }
      if (step === 'species') {
        const s = SPECIES.find((x) => x.key === k)
        if (s) {
          setSpecies(s.code)
          setCount('')
          setStep('count')
        }
        return
      }
      if (step === 'count') {
        if (k === 'DEL') setCount((c) => c.slice(0, -1))
        else if (k === 'OK') {
          if (Number(count) > 0) setStep('confirm')
          else setError('bad_count')
        } else if (/^[0-9]$/.test(k)) {
          setCount((c) => (c.length < 5 && !(c === '' && k === '0') ? c + k : c))
        }
        return
      }
      if (step === 'confirm') {
        if (k === 'OK') save()
        return
      }
      if (step === 'done') {
        if (k === '1') {
          setSpecies('')
          setCount('')
          setStep('species')
        } else if (k === 'OK') onExit()
      }
    },
    [busy, say, step, count, onExit, save]
  )

  const optionClass = 'h-16 rounded-2xl bg-white/15 border border-white/25 text-2xl font-bold flex items-center gap-4 px-5'
  const badge = 'w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center'

  return (
    <>
      <motion.div
        key={step}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className='rounded-3xl bg-white/10 border border-white/20 backdrop-blur p-5 flex flex-col gap-3'
      >
        <p className='text-xl leading-snug font-semibold'>{prompt}</p>
        <button
          type='button'
          onClick={say}
          className='self-start flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500 font-semibold'
        >
          <Volume2 className='w-5 h-5' />
          {t(lang, 'hear')}
        </button>

        {step === 'species' && (
          <div className='grid gap-3 mt-1'>
            {SPECIES.map((s) => (
              <button key={s.code} type='button' onClick={() => handleKey(s.key)} className={optionClass}>
                <span className={badge}>{s.key}</span>
                {ta(lang, 'sp_' + s.code)}
              </button>
            ))}
          </div>
        )}

        {(step === 'count' || step === 'confirm') && (
          <div className='text-3xl font-bold text-center py-3 rounded-2xl bg-black/30'>
            {speciesName}: {count || '_'}
          </div>
        )}

        {step === 'done' && (
          <div className='grid gap-3 mt-1'>
            <div className='text-2xl font-bold text-center py-3 rounded-2xl bg-emerald-500/30 border border-emerald-300/50'>
              {speciesName}: {count}
            </div>
            <button type='button' onClick={() => handleKey('1')} className={optionClass}>
              <span className={badge}>1</span>
              {ta(lang, 'add_more')}
            </button>
            <button type='button' onClick={onExit} className={optionClass}>
              <span className='w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center'>#</span>
              {ta(lang, 'add_menu')}
            </button>
          </div>
        )}

        {error && (
          <div role='alert' className='rounded-xl bg-red-500/25 border border-red-300/50 p-3 text-base'>
            {ta(lang, 'err_' + error)}
          </div>
        )}
      </motion.div>

      {(step === 'count' || step === 'confirm') && (
        <div className='grid grid-cols-3 gap-3'>
          <button type='button' onClick={() => handleKey('#')} className='h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center gap-2 font-semibold'>
            <ArrowLeft className='w-5 h-5' />
            {t(lang, 'back')}
          </button>
          <button
            type='button'
            disabled={step === 'confirm'}
            onClick={() => handleKey('DEL')}
            className='h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center gap-2 font-semibold disabled:opacity-40'
          >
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
            {step === 'count' ? ta(lang, 'add_next') : ta(lang, 'add_save')}
          </button>
        </div>
      )}

      <Dialpad onKey={handleKey} captions={{ '*': t(lang, 'repeat'), '#': t(lang, 'back') }} disabled={busy} />
    </>
  )
}
