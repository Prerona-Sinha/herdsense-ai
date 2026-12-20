import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Volume2 } from 'lucide-react'
import Dialpad from './Dialpad.jsx'
import { useAuth } from '../../auth/AuthContext.jsx'
import { listMyAnimals, totalsBySpecies } from '../../farmer/animalList.js'
import { ta } from '../../farmer/i18nAnimals.js'
import { tm } from '../../farmer/i18nMyAnimals.js'
import { t } from '../../farmer/i18n.js'
import { speak } from '../../farmer/speech.js'

export default function MyAnimals({ onExit }) {
  const { lang, session } = useAuth()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function run() {
      if (!session?.user?.id) {
        setLoading(false)
        return
      }
      try {
        const data = await listMyAnimals(session.user.id)
        if (!cancelled) setRows(data)
      } catch (e) {
        console.error('Load animals failed', e)
        if (!cancelled) setError('load_failed')
      }
      if (!cancelled) setLoading(false)
    }
    run()
    return () => {
      cancelled = true
    }
  }, [session])

  const totals = useMemo(() => totalsBySpecies(rows), [rows])
  const grand = useMemo(() => Object.values(totals).reduce((s, n) => s + n, 0), [totals])

  const text = useMemo(() => {
    if (loading) return tm(lang, 'my_loading')
    if (error) return tm(lang, 'err_' + error)
    if (grand === 0) return tm(lang, 'my_empty')
    const list = Object.entries(totals)
      .map(([sp, n]) => ta(lang, 'sp_' + sp) + ' ' + n)
      .join('. ')
    return tm(lang, 'my_summary', { total: grand, list })
  }, [loading, error, grand, totals, lang])

  const say = useCallback(() => speak(text, lang), [text, lang])

  useEffect(() => {
    say()
  }, [say])

  const handleKey = useCallback(
    (k) => {
      if (k === '*') say()
      else if (k === '#') onExit()
    },
    [say, onExit]
  )

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className='rounded-3xl bg-white/10 border border-white/20 backdrop-blur p-5 flex flex-col gap-3'
      >
        <p className='text-xl leading-snug font-semibold'>{text}</p>
        <button type='button' onClick={say} className='self-start flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500 font-semibold'>
          <Volume2 className='w-5 h-5' />
          {t(lang, 'hear')}
        </button>

        {!loading && !error && grand > 0 && (
          <div className='grid gap-3 mt-1'>
            {Object.entries(totals).map(([sp, n]) => (
              <div key={sp} className='h-16 rounded-2xl bg-white/15 border border-white/25 px-5 flex items-center justify-between text-2xl font-bold'>
                <span>{ta(lang, 'sp_' + sp)}</span>
                <span className='text-emerald-200'>{n}</span>
              </div>
            ))}
            <div className='h-14 rounded-2xl bg-emerald-500/30 border border-emerald-300/50 px-5 flex items-center justify-between text-xl font-bold'>
              <span>{tm(lang, 'my_total')}</span>
              <span>{grand}</span>
            </div>
          </div>
        )}

        {error && (
          <div role='alert' className='rounded-xl bg-red-500/25 border border-red-300/50 p-3 text-base'>
            {tm(lang, 'err_' + error)}
          </div>
        )}
      </motion.div>

      <button type='button' onClick={onExit} className='h-14 rounded-2xl bg-white/15 border border-white/25 font-semibold text-lg'>
        # {tm(lang, 'my_back')}
      </button>

      <Dialpad onKey={handleKey} captions={{ '*': t(lang, 'repeat'), '#': t(lang, 'back') }} />
    </>
  )
}
