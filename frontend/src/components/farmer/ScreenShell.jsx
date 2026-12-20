import { useCallback, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Volume2 } from 'lucide-react'
import Dialpad from './Dialpad.jsx'
import { useAuth } from '../../auth/AuthContext.jsx'
import { t } from '../../farmer/i18n.js'
import { speak } from '../../farmer/speech.js'

// Common frame for farmer screens: shows text, speaks it, handles * (repeat) and # (back).
export default function ScreenShell({ text, speech, onKey, onExit, disabled = false, children }) {
  const { lang } = useAuth()
  const spoken = speech || text
  const say = useCallback(() => speak(spoken, lang), [spoken, lang])

  useEffect(() => {
    say()
  }, [say])

  const handleKey = useCallback(
    (k) => {
      if (k === '*') say()
      else if (k === '#') onExit()
      else if (onKey) onKey(k)
    },
    [say, onExit, onKey]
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
        {children}
      </motion.div>

      <button type='button' onClick={onExit} className='h-14 rounded-2xl bg-white/15 border border-white/25 font-semibold text-lg'>
        # {t(lang, 'back')}
      </button>

      <Dialpad onKey={handleKey} captions={{ '*': t(lang, 'repeat'), '#': t(lang, 'back') }} disabled={disabled} />
    </>
  )
}
