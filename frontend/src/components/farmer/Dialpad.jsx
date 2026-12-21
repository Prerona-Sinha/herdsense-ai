import { useEffect } from 'react'
import { motion } from 'framer-motion'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']

export default function Dialpad({ onKey, captions = {}, disabled = false }) {
  useEffect(() => {
    const handler = (e) => {
      if (disabled) return
      if (/^[0-9*#]$/.test(e.key)) onKey(e.key)
      else if (e.key === 'Backspace') onKey('DEL')
      else if (e.key === 'Enter') onKey('OK')
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onKey, disabled])

  return (
    <div className='grid grid-cols-3 gap-3'>
      {KEYS.map((k) => (
        <motion.button
          key={k}
          type='button'
          whileTap={{ scale: 0.92 }}
          disabled={disabled}
          onClick={() => onKey(k)}
          className='h-20 rounded-2xl bg-white/15 border border-white/25 backdrop-blur text-white flex flex-col items-center justify-center active:bg-white/30 disabled:opacity-50'
          aria-label={captions[k] ? k + ' ' + captions[k] : k}
        >
          <span className='text-3xl font-bold leading-none'>{k}</span>
          {captions[k] && <span className='text-[11px] mt-1 text-emerald-100'>{captions[k]}</span>}
        </motion.button>
      ))}
    </div>
  )
}
