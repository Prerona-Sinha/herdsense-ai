import { Check, Delete } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext.jsx'
import { t } from '../../farmer/i18n.js'

// Shows the typed 10 digit number with Delete and OK buttons.
export default function PhoneEntry({ value, onDelete, onOk, busy, okLabel }) {
  const { lang } = useAuth()
  return (
    <>
      <div className='text-3xl font-mono tracking-widest text-center py-3 rounded-2xl bg-black/30'>+91 {value || '__________'}</div>
      <div className='grid grid-cols-2 gap-3'>
        <button type='button' onClick={onDelete} className='h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center gap-2 font-semibold'>
          <Delete className='w-5 h-5' />
          {t(lang, 'delete')}
        </button>
        <button type='button' disabled={busy} onClick={onOk} className='h-14 rounded-2xl bg-emerald-500 flex items-center justify-center gap-2 font-bold disabled:opacity-60'>
          <Check className='w-5 h-5' />
          {okLabel}
        </button>
      </div>
    </>
  )
}
