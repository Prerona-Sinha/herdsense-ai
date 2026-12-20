import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from 'framer-motion'
import { Info } from 'lucide-react'

// Building blocks for the admin Overview. Calm motion: things arrive quickly and settle slowly.
export const EXPO = [0.16, 1, 0.3, 1]
export const IN_OUT = [0.65, 0, 0.35, 1]
const SOFT = [0.22, 1, 0.36, 1]

export const num = (n) => Math.round(n).toLocaleString('en-US')
export const pct = (n, d = 0) => n.toFixed(d) + '%'

/** A figure that counts up to its value. */
export function Count({ value, format = num, duration = 1.2, delay = 0, className }) {
  const reduce = useReducedMotion()
  const mv = useMotionValue(0)
  const text = useTransform(mv, (v) => format(v))
  useEffect(() => {
    if (reduce) {
      mv.set(value)
      return undefined
    }
    const c = animate(mv, value, { duration, delay, ease: [0.33, 1, 0.68, 1] })
    return () => c.stop()
  }, [value, duration, delay, reduce, mv])
  return <motion.span className={className}>{text}</motion.span>
}

export function InfoDot({ text }) {
  return (
    <span className="ov-faint inline-grid place-items-center rounded-full" tabIndex={0} role="note" aria-label={text} title={text}>
      <Info size={14} aria-hidden="true" />
    </span>
  )
}

/** A card landing in reading order: up, a touch of scale, settle. */
export function Land({ i = 0, className = '', children, label }) {
  return (
    <motion.section
      aria-label={label}
      className={className}
      initial={{ opacity: 0, y: 26, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.9, ease: EXPO, delay: 0.05 + i * 0.07 }}
    >
      {children}
    </motion.section>
  )
}

/** The four coloured figures at the top. */
export function KpiTile({ i, tone, label, tip, value, format, chip, foot, footTo, children, footLink }) {
  return (
    <motion.article
      className={'ov-tile ov-' + tone + ' grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:p-4'}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: SOFT, delay: 0.1 + i * 0.08 }}
      whileHover={{ y: -3, transition: { duration: 0.45, ease: SOFT } }}
    >
      <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: 'rgba(20,32,42,.76)' }}>
        {label} <InfoDot text={tip} />
      </h2>
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-2">
          <p className="whitespace-nowrap text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[24px]">
            <Count value={value} format={format} duration={1.3} delay={0.3} />
          </p>
          <p className="flex flex-wrap items-center gap-1.5 text-[12.5px]" style={{ color: 'rgba(20,32,42,.7)' }}>
            <span className="ov-chip">{chip}</span>
            <span>{foot}</span>
          </p>
        </div>
        <div className="flex h-11 w-[84px] flex-none items-end justify-end max-sm:hidden" aria-hidden="true">{children}</div>
      </div>
      {footLink}
    </motion.article>
  )
}

/** Small bars that rise from the bottom. */
export function MiniBars({ values, delay = 0.4 }) {
  const max = Math.max(1, ...values)
  return (
    <span className="flex h-[42px] items-stretch gap-[5px]">
      {values.map((v, i) => (
        <span key={i} className="relative w-[13px] overflow-hidden rounded-[5px]" style={{ background: 'rgba(20,32,42,.08)' }}>
          <motion.span
            className="absolute inset-0 rounded-[5px]"
            style={{ background: i === values.length - 1 ? '#14202a' : 'rgba(20,32,42,.32)' }}
            initial={{ y: '100%' }}
            animate={{ y: (1 - Math.min(1, (v * 0.92) / max)) * 100 + '%' }}
            transition={{ duration: 1, ease: EXPO, delay: delay + i * 0.08 }}
          />
        </span>
      ))}
    </span>
  )
}

export function MiniRing({ share, delay = 0.4 }) {
  return (
    <span className="relative h-[46px] w-[46px]">
      <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
        <circle cx="22" cy="22" r="17" fill="none" strokeWidth={5} stroke="rgba(20,32,42,.1)" />
        <motion.circle cx="22" cy="22" r="17" fill="none" strokeWidth={5} stroke="#14202a" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: share }} transition={{ duration: 1.4, ease: IN_OUT, delay }} />
      </svg>
      <b className="absolute inset-0 grid place-items-center text-[11px] font-semibold"><Count value={share * 100} format={(n) => Math.round(n) + '%'} duration={1.4} delay={delay} /></b>
    </span>
  )
}

/** A thin trace of a series, drawn in. */
export function Spark({ values, delay = 0.4 }) {
  const id = useId().replace(/:/g, '')
  const pts = values.length > 1 ? values : [0, ...values, 0]
  const lo = Math.min(...pts)
  const hi = Math.max(...pts)
  const span = hi - lo || 1
  const xy = pts.map((v, i) => [4 + (i * 76) / (pts.length - 1), 34 - ((v - lo) / span) * 28])
  const line = xy.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(' ')
  const end = xy[xy.length - 1]
  return (
    <svg viewBox="0 0 84 40" className="h-10 w-[84px] overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#14202a" stopOpacity="0.25" />
          <stop offset="1" stopColor="#14202a" stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path d={line + ' L80 40 L4 40 Z'} fill={'url(#' + id + ')'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: delay + 0.6 }} />
      <motion.path d={line} fill="none" stroke="#14202a" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.3, ease: IN_OUT, delay }} />
      <motion.circle cx={end[0]} cy={end[1]} r={3.2} fill="#fff" stroke="#14202a" strokeWidth={2.2} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.5, ease: SOFT, delay: delay + 1.15 }} />
    </svg>
  )
}

const TICKS = 31
const GAUGE_ARC = 'M30 125 A90 90 0 0 1 210 125'
const TICK_LINES = Array.from({ length: TICKS }, (_, i) => {
  const a = Math.PI - (i / (TICKS - 1)) * Math.PI
  const r1 = 104
  const r2 = i % 5 === 0 ? 113 : 109
  return { x1: 120 + r1 * Math.cos(a), y1: 125 - r1 * Math.sin(a), x2: 120 + r2 * Math.cos(a), y2: 125 - r2 * Math.sin(a) }
})

/** One tweened value drives the arc, the knob, the ticks and the figure. */
export function Gauge({ score }) {
  const id = useId().replace(/:/g, '')
  const reduce = useReducedMotion()
  const v = useMotionValue(0)
  const first = useRef(true)
  useEffect(() => {
    if (reduce) {
      v.set(score)
      return undefined
    }
    const c = animate(v, score, { duration: 1.7, delay: first.current ? 0.35 : 0, ease: IN_OUT })
    first.current = false
    return () => c.stop()
  }, [score, reduce, v])
  const len = useTransform(v, (x) => x / 100)
  const kx = useTransform(v, (x) => 120 + 90 * Math.cos(Math.PI - (x / 100) * Math.PI))
  const ky = useTransform(v, (x) => 125 - 90 * Math.sin(Math.PI - (x / 100) * Math.PI))
  const txt = useTransform(v, (x) => String(Math.round(x)))
  const [lit, setLit] = useState(-1)
  useMotionValueEvent(v, 'change', (x) => {
    const n = x > 0.5 ? Math.round((x / 100) * (TICKS - 1)) : -1
    setLit((p) => (p === n ? p : n))
  })
  return (
    <div className="relative mx-auto mt-0.5 w-full max-w-[290px]">
      <svg viewBox="0 0 240 136" className="block h-auto w-full overflow-visible" role="img" aria-label={'Herd health score ' + score + ' of 100'}>
        <defs>
          <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#a9d2f1" />
            <stop offset=".55" stopColor="#a7e1ca" />
            <stop offset="1" stopColor="#f1e08f" />
          </linearGradient>
        </defs>
        {TICK_LINES.map((t, i) => (
          <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="#f3f7f8" strokeWidth={2} strokeLinecap="round" style={{ opacity: i <= lit ? 0.85 : 0.14, transition: 'opacity .25s' }} />
        ))}
        <path d={GAUGE_ARC} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth={16} strokeLinecap="round" />
        <motion.path d={GAUGE_ARC} fill="none" stroke={'url(#' + id + ')'} strokeWidth={16} strokeLinecap="round" style={{ pathLength: len }} />
        <motion.circle r={10} cx={kx} cy={ky} fill="#0f1f1c" stroke="#f3f7f8" strokeWidth={3} />
        <motion.circle r={4} cx={kx} cy={ky} fill="#f3f7f8" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 grid justify-items-center gap-0.5">
        <motion.b className="text-[34px] font-semibold leading-none tracking-[-0.035em]">{txt}</motion.b>
        <small className="text-xs" style={{ color: 'rgba(243,247,248,.7)' }}>of 100 points</small>
      </div>
    </div>
  )
}

/** Hourly average risk as hatched bars; the one you point at fills in and shows a tooltip. */
export function RiskBars({ points }) {
  const reduce = useReducedMotion()
  const [pinned, setPinned] = useState(points.length - 1)
  const [shown, setShown] = useState(points.length - 1)
  const btns = useRef([])
  const n = points.length
  useEffect(() => {
    setPinned(n - 1)
    setShown(n - 1)
  }, [n])
  const avg = n ? points.reduce((s, p) => s + p.value, 0) / n : 0
  const [narrow, setNarrow] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)')
    const sync = () => setNarrow(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  const labelEvery = narrow ? Math.max(1, Math.ceil(n / 3)) : n > 18 ? 4 : n > 10 ? 2 : 1
  const cur = points[shown]
  const onKey = (i) => (e) => {
    const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
    if (next < 0 || next > n - 1) return
    e.preventDefault()
    setPinned(next)
    setShown(next)
    btns.current[next]?.focus()
  }
  if (!n) return <p className="ov-faint py-16 text-center text-sm">No readings in the last 24 hours yet.</p>
  const shift = Math.min(90, Math.max(10, ((shown + 0.5) / n) * 100))
  return (
    <div className="relative pb-7">
      <div className="relative h-[238px] max-sm:h-[210px]">
        <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
          {[100, 75, 50, 25, 0].map((t, i) => (
            <div key={t} className="relative h-0 pl-9">
              <motion.i className="block origin-left border-t border-dashed" style={{ borderColor: 'rgba(20,32,42,.16)' }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.1, ease: EXPO, delay: 0.4 + i * 0.06 }} />
              <span className="ov-faint absolute left-0 -top-2 w-7 text-right text-[11px]">{t}</span>
            </div>
          ))}
        </div>
        <motion.div
          className="pointer-events-none absolute left-9 right-0 top-0 z-[2] h-0 border-t-[1.5px] border-dashed"
          style={{ borderColor: '#2f9a7e' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, y: 238 * (1 - Math.min(100, avg) / 100) }}
          transition={{ duration: 1, ease: EXPO, delay: 0.9 }}
          aria-hidden="true"
        >
          <span className="absolute -top-[21px] right-0 rounded-md px-[7px] py-px text-[11px] font-semibold" style={{ background: '#d3ecee', color: '#1b6e78' }}>avg {avg.toFixed(1)}</span>
        </motion.div>
        <div
          role="group"
          aria-label="Average risk score for each hour of the last 24 hours. Use the arrow keys to read each bar."
          className="absolute inset-y-0 left-9 right-0 grid"
          style={{ gridTemplateColumns: 'repeat(' + n + ', minmax(0, 1fr))' }}
          onPointerLeave={(e) => { if (e.pointerType === 'mouse') setShown(pinned) }}
        >
          {points.map((p, i) => {
            const on = i === shown
            return (
              <button
                key={i}
                ref={(el) => { btns.current[i] = el }}
                type="button"
                tabIndex={i === pinned ? 0 : -1}
                aria-label={p.label + ': average risk ' + p.value.toFixed(1)}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') setShown(i) }}
                onClick={() => { setPinned(i); setShown(i) }}
                onFocus={() => setShown(i)}
                onBlur={() => setShown(pinned)}
                onKeyDown={onKey(i)}
                className="group relative flex h-full justify-center rounded-[10px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-slate-800"
              >
                <span className="relative h-full w-[min(22px,70%)] overflow-hidden rounded-full">
                  <motion.span
                    className={'absolute inset-0 rounded-full transition-opacity duration-300 ' + (on ? 'ov-lens' : 'ov-hatch')}
                    initial={{ y: '100%' }}
                    animate={{ y: (1 - Math.min(100, p.value) / 100) * 100 + '%' }}
                    transition={reduce ? { duration: 0 } : { duration: 1.1, ease: EXPO, delay: 0.35 + i * 0.03 }}
                  />
                </span>
                {i % labelEvery === 0 && (
                  <span className={'absolute -bottom-[25px] whitespace-nowrap text-[11px] transition-colors ' + (on ? 'font-semibold' : 'ov-faint')}>{p.label}</span>
                )}
              </button>
            )
          })}
          <AnimatePresence>
            {cur && (
              <motion.div
                key="tip"
                className="pointer-events-none absolute top-0 z-[3]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, left: ((shown + 0.5) / n) * 100 + '%' }}
                transition={{ left: { duration: 0.5, ease: EXPO }, opacity: { duration: 0.4, delay: 1.4 } }}
                aria-hidden="true"
              >
                <div className="ov-tip absolute top-0 min-w-[150px] rounded-xl px-3 py-2.5 text-xs" style={{ transform: 'translateX(-' + shift + '%)' }}>
                  <p className="mb-1.5 font-semibold">{cur.label}</p>
                  <dl className="m-0 grid gap-1">
                    <div className="flex justify-between gap-4"><dt className="opacity-70">Avg risk</dt><dd className="m-0 font-semibold">{cur.value.toFixed(1)}</dd></div>
                    <div className="flex justify-between gap-4"><dt className="opacity-70">vs average</dt><dd className="m-0 font-semibold" style={{ color: cur.value > avg ? '#ff9ea2' : '#5ee6b4' }}>{cur.value > avg ? '+' : '-'}{Math.abs(cur.value - avg).toFixed(1)}</dd></div>
                  </dl>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{cur ? cur.label + ': average risk ' + cur.value.toFixed(1) : ''}</p>
    </div>
  )
}

export const STATUS = [
  { key: 'healthy', label: 'Healthy', color: '#10b981', rgb: '16,185,129' },
  { key: 'watch', label: 'Watch', color: '#f59e0b', rgb: '245,158,11' },
  { key: 'critical', label: 'Critical', color: '#e11d48', rgb: '225,29,72' },
]

/** Species across, health status down. The deeper the colour, the more animals. */
export function SpeciesHeat({ species, labels }) {
  const [hot, setHot] = useState(null)
  const first = useRef(true)
  useEffect(() => { first.current = false }, [])
  const rowMax = (k) => Math.max(1, ...species.map((s) => s[k]))
  return (
    <div className="relative">
      <div
        className="grid items-center gap-[7px]"
        style={{ gridTemplateColumns: '72px repeat(' + species.length + ', minmax(0, 1fr))' }}
        role="table"
        aria-label="Animals by species and health status"
        onPointerLeave={() => setHot(null)}
      >
        <span />
        {species.map((s) => <span key={s.species} className="ov-faint truncate text-center text-[11px]" role="columnheader">{labels[s.species] || s.species}</span>)}
        {STATUS.map((st, r) => (
          <div key={st.key} className="contents" role="row">
            <span className="ov-faint flex items-center gap-1.5 text-[11px]" role="rowheader"><i className="h-2 w-2 rounded-full" style={{ background: st.color }} />{st.label}</span>
            {species.map((s, c) => {
              const v = s[st.key]
              const alpha = v <= 0 ? 0.07 : 0.2 + (v / rowMax(st.key)) * 0.72
              const on = hot && hot.r === r && hot.c === c
              return (
                <motion.span
                  key={s.species}
                  role="cell"
                  title={(labels[s.species] || s.species) + ': ' + v + ' ' + st.label.toLowerCase()}
                  onPointerEnter={() => setHot({ r, c })}
                  className="grid h-11 place-items-center rounded-[11px] text-[13px] font-semibold"
                  style={{ background: 'rgba(' + st.rgb + ',' + alpha + ')', color: alpha > 0.62 ? '#fff' : '#14202a', boxShadow: on ? '0 0 0 2px #fff, 0 0 0 3.5px #14202a' : undefined, transition: 'box-shadow .2s' }}
                  initial={first.current ? { scale: 0.3, opacity: 0 } : false}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.7, ease: SOFT, delay: 0.5 + (r * species.length + c) * 0.04 }}
                >
                  {v}
                </motion.span>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

const GAP = 1.4

/** Share of the herd that is healthy, on watch or critical. */
export function StatusDonut({ parts, total }) {
  const [focus, setFocus] = useState(-1)
  const first = useRef(true)
  useEffect(() => { first.current = false }, [])
  let acc = 0
  const segs = parts.map((p) => {
    const len = total ? (p.value / total) * 100 : 0
    const s = { start: acc, len }
    acc += len
    return s
  })
  const k = focus < 0 ? 0 : focus
  const p = parts[k]
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_168px] items-center gap-[18px] max-sm:grid-cols-1">
      <ul className="m-0 grid list-none gap-0.5 p-0 max-sm:row-start-2">
        {parts.map((part, i) => (
          <li key={part.label}>
            <button
              type="button"
              aria-pressed={focus === i}
              aria-label={part.label + ': ' + part.value + ' animals'}
              onPointerEnter={() => setFocus(i)}
              onPointerLeave={() => setFocus(-1)}
              onFocus={() => setFocus(i)}
              onBlur={() => setFocus(-1)}
              onClick={() => setFocus((f) => (f === i ? -1 : i))}
              className={'-ml-2 flex w-full items-center gap-[9px] rounded-[9px] px-2 py-1.5 transition-[background-color,opacity] duration-200 hover:bg-[rgba(20,32,42,.07)] ' + (focus >= 0 && focus !== i ? 'opacity-40' : '')}
            >
              <i className="h-2.5 w-2.5 flex-none rounded-[3px]" style={{ background: part.color }} />
              <span className="ov-muted flex-1 text-left text-[12.5px]">{part.label}</span>
              <b className="text-[12.5px] font-semibold"><Count value={part.value} duration={1.1} delay={0.5} /></b>
            </button>
          </li>
        ))}
      </ul>
      <div className="relative aspect-square w-[168px] max-sm:row-start-1 max-sm:w-40 max-sm:justify-self-center">
        <svg viewBox="0 0 160 160" className="block h-full w-full overflow-visible" role="img" aria-label="Herd status split">
          <circle cx="80" cy="80" r="62" fill="none" stroke="rgba(20,32,42,.07)" strokeWidth={20} />
          {segs.map((s, i) => (
            <motion.circle
              key={i}
              cx="80" cy="80" r="62" fill="none" strokeWidth={20}
              stroke={parts[i].color}
              onPointerEnter={() => setFocus(i)}
              onPointerLeave={() => setFocus(-1)}
              initial={{ pathLength: 0, rotate: -90 }}
              animate={{ pathLength: Math.max(0, s.len - GAP) / 100, rotate: -90 + (s.start + GAP / 2) * 3.6, opacity: focus < 0 || focus === i ? 1 : 0.32, scale: focus === i ? 1.06 : 1 }}
              transition={{ pathLength: { duration: 1.1, ease: IN_OUT, delay: first.current ? 0.5 + i * 0.18 : 0.1 }, rotate: { duration: 1.1, ease: IN_OUT, delay: first.current ? 0.5 + i * 0.18 : 0.1 }, default: { duration: 0.45, ease: SOFT } }}
              style={{ originX: '50%', originY: '50%' }}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <b className="text-[26px] font-semibold leading-[1.1] tracking-[-0.03em]"><Count value={p && total ? (p.value / total) * 100 : 0} format={(n) => Math.round(n) + '%'} duration={0.6} /></b>
          <small className="ov-faint text-xs">{p ? p.label : ''}</small>
        </div>
      </div>
    </div>
  )
}
