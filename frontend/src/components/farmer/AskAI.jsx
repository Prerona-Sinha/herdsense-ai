import { useAuth } from '../../auth/AuthContext.jsx'
import ScreenShell from './ScreenShell.jsx'
import { tf } from '../../farmer/i18nFarm.js'

const TOPICS = ['1', '2', '3', '4', '5']
import { useState } from 'react'

// Keypad-driven guidance on common problems (fixed advice, not a live AI model yet).
export default function AskAI({ onExit }) {
  const { lang } = useAuth()
  const [topic, setTopic] = useState(null)

  const text = topic ? tf(lang, 'ai_t' + topic) : tf(lang, 'ai_title')
  const speech = topic
    ? tf(lang, 'ai_a' + topic) + ' ' + tf(lang, 'ai_note') + ' ' + tf(lang, 'ai_back')
    : tf(lang, 'ai_menu')

  const onKey = (k) => {
    if (TOPICS.includes(k)) setTopic(k)
  }
  const exit = () => {
    if (topic) setTopic(null)
    else onExit()
  }

  return (
    <ScreenShell text={text} speech={speech} onKey={onKey} onExit={exit}>
      {!topic && (
        <div className='grid gap-3 mt-1'>
          {TOPICS.map((k) => (
            <button
              key={k}
              type='button'
              onClick={() => onKey(k)}
              className='h-16 rounded-2xl bg-white/15 border border-white/25 text-xl font-bold flex items-center gap-4 px-5'
            >
              <span className='w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center'>{k}</span>
              {tf(lang, 'ai_t' + k)}
            </button>
          ))}
        </div>
      )}
      {topic && (
        <div className='grid gap-3 mt-1'>
          <p className='rounded-2xl bg-white/15 border border-white/25 p-4 text-lg leading-snug'>{tf(lang, 'ai_a' + topic)}</p>
          <p className='text-sm text-emerald-100'>{tf(lang, 'ai_note')}</p>
        </div>
      )}
    </ScreenShell>
  )
}
