import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Bell, Bot, FileText, Languages, LogOut, PawPrint, PlusCircle, Siren, Stethoscope, Users, Volume2 } from 'lucide-react'
import FarmerLayout from '../../components/farmer/FarmerLayout.jsx'
import AddAnimal from '../../components/farmer/AddAnimal.jsx'
import MyAnimals from '../../components/farmer/MyAnimals.jsx'
import { useAuth } from '../../auth/AuthContext.jsx'
import { LANGUAGES, t } from '../../farmer/i18n.js'
import { speak } from '../../farmer/speech.js'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
const ICONS = { 1: PlusCircle, 2: PawPrint, 3: Stethoscope, 4: Bell, 5: Bot, 6: FileText, 7: Users, 8: Languages, 9: Siren }

export default function FarmerHome() {
  const { lang, setLang, profile, signOut } = useAuth()
  const [view, setView] = useState('menu')
  const [notice, setNotice] = useState('')
  const interacted = useRef(false)

  const speakMenu = useCallback(() => {
    const text = t(lang, 'menu_prompt') + ' ' + KEYS.map((k) => k + '. ' + t(lang, 'menu_' + k)).join('. ')
    speak(text, lang)
  }, [lang])

  const handleKey = useCallback(
    (k) => {
      // Sub-screens such as Add animal and My animals handle their own keys.
      if (view === 'add' || view === 'my') return
      interacted.current = true
      setNotice('')
      if (k === '*') {
        if (view === 'lang') speak(t(lang, 'pick_language'), lang)
        else speakMenu()
        return
      }
      if (k === '#') {
        setView('menu')
        return
      }
      if (view === 'lang') {
        const l = LANGUAGES.find((x) => x.key === k)
        if (l) {
          setLang(l.code)
          setView('menu')
          speak(t(l.code, 'menu_prompt'), l.code)
        }
        return
      }
      if (k === '8') {
        setView('lang')
        speak(t(lang, 'pick_language'), lang)
        return
      }
      if (k === '1') {
        setView('add')
        return
      }
      if (k === '2') {
        setView('my')
        return
      }
      if (KEYS.includes(k)) {
        const msg = t(lang, 'coming_soon')
        setNotice(msg)
        speak(msg, lang)
      }
    },
    [view, lang, setLang, speakMenu]
  )

  useEffect(() => {
    const handler = (e) => {
      if (/^[0-9*#]$/.test(e.key)) handleKey(e.key)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handleKey])

  const name = profile?.full_name ? ', ' + profile.full_name : ''

  const logoutButton = (
    <button type='button' onClick={signOut} className='flex items-center gap-2 px-3 py-2 rounded-full bg-white/15 border border-white/25 text-sm font-semibold'>
      <LogOut className='w-4 h-4' />
      {t(lang, 'logout')}
    </button>
  )

  if (view === 'add' || view === 'my') {
    const exit = () => {
      setView('menu')
      speakMenu()
    }
    return (
      <FarmerLayout right={logoutButton}>
        {view === 'add' ? <AddAnimal onExit={exit} /> : <MyAnimals onExit={exit} />}
      </FarmerLayout>
    )
  }

  return (
    <FarmerLayout right={logoutButton}>
      <div className='rounded-3xl bg-white/10 border border-white/20 backdrop-blur p-5 flex flex-col gap-2'>
        <p className='text-2xl font-bold'>{t(lang, 'greet') + name}</p>
        <p className='text-lg'>{view === 'lang' ? t(lang, 'pick_language') : t(lang, 'menu_prompt')}</p>
        <button
          type='button'
          onClick={() => {
            interacted.current = true
            if (view === 'lang') speak(t(lang, 'pick_language'), lang)
            else speakMenu()
          }}
          className='self-start mt-1 flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500 font-semibold'
        >
          <Volume2 className='w-5 h-5' />
          {t(lang, 'hear')}
        </button>
        {profile && !profile.onboarding_completed && (
          <p className='mt-2 text-amber-200 text-base'>{t(lang, 'setup_pending')}</p>
        )}
        {notice && (
          <p role='status' className='mt-2 rounded-xl bg-amber-500/25 border border-amber-300/50 p-3'>
            {notice}
          </p>
        )}
      </div>

      {view === 'menu' ? (
        <div className='grid grid-cols-3 gap-3'>
          {KEYS.map((k) => {
            const Icon = ICONS[k]
            return (
              <motion.button
                key={k}
                type='button'
                whileTap={{ scale: 0.93 }}
                onClick={() => handleKey(k)}
                className={'min-h-[7.5rem] rounded-2xl border backdrop-blur p-2 flex flex-col items-center justify-center gap-1 text-center ' + (k === '9' ? 'bg-red-500/30 border-red-300/50' : 'bg-white/15 border-white/25')}
              >
                <span className='text-3xl font-bold leading-none'>{k}</span>
                <Icon className='w-6 h-6 text-emerald-200' />
                <span className='text-sm font-semibold leading-tight'>{t(lang, 'menu_' + k)}</span>
              </motion.button>
            )
          })}
        </div>
      ) : (
        <div className='grid gap-3'>
          {LANGUAGES.map((l) => (
            <button key={l.code} type='button' onClick={() => handleKey(l.key)} className='h-16 rounded-2xl bg-white/15 border border-white/25 text-2xl font-bold flex items-center gap-4 px-5'>
              <span className='w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center'>{l.key}</span>
              {l.name}
            </button>
          ))}
        </div>
      )}

      {profile?.role === 'admin' && (
        <Link to='/admin' className='text-center text-emerald-200 underline'>
          {t(lang, 'admin')}
        </Link>
      )}
    </FarmerLayout>
  )
}
