import { createContext, useContext, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'

// Animated sidebar (converted from the Next.js / TypeScript version to plain JSX for Vite and React Router).

const SidebarContext = createContext(undefined)

export function useSidebar() {
  const context = useContext(SidebarContext)
  if (!context) throw new Error('useSidebar must be used within a SidebarProvider')
  return context
}

export function SidebarProvider({ children, open: openProp, setOpen: setOpenProp, animate = true }) {
  const [openState, setOpenState] = useState(false)
  const open = openProp !== undefined ? openProp : openState
  const setOpen = setOpenProp !== undefined ? setOpenProp : setOpenState
  return <SidebarContext.Provider value={{ open, setOpen, animate }}>{children}</SidebarContext.Provider>
}

// Desktop: 64px wide, grows to 280px while the mouse is over it.
export function DesktopSidebar({ className = '', children, ...props }) {
  const { open, setOpen, animate } = useSidebar()
  return (
    <motion.div
      className={'h-screen sticky top-0 self-start px-3 py-4 hidden lg:flex lg:flex-col flex-shrink-0 overflow-hidden ' + className}
      initial={false}
      animate={{ width: animate ? (open ? '280px' : '64px') : '280px' }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      {...props}
    >
      {children}
    </motion.div>
  )
}

// Mobile: full-screen panel that slides in from the left. Opened by the menu button in the top bar.
export function MobileSidebar({ open, onClose, className = '', children }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ x: '-100%', opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '-100%', opacity: 0 }}
          transition={{ duration: 0.3, ease: 'easeInOut' }}
          className={'fixed h-full w-full inset-0 bg-white p-8 z-[100] flex flex-col justify-between lg:hidden ' + className}
        >
          <button type="button" onClick={onClose} aria-label="Close navigation" className="absolute right-8 top-8 z-50 text-slate-800 cursor-pointer">
            <X />
          </button>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function SidebarLink({ link, className = '', onClick }) {
  const { open, animate } = useSidebar()
  return (
    <NavLink
      to={link.href}
      end={link.end}
      onClick={onClick}
      className={({ isActive }) =>
        'flex items-center justify-start gap-3 group/sidebar rounded-xl px-2.5 py-2.5 transition-colors ' +
        (isActive ? 'bg-emerald-100 text-emerald-800 ' : 'text-slate-700 hover:bg-slate-100 ') +
        className
      }
    >
      <span className="shrink-0">{link.icon}</span>
      <motion.span
        animate={{
          display: animate ? (open ? 'inline-block' : 'none') : 'inline-block',
          opacity: animate ? (open ? 1 : 0) : 1,
        }}
        className="text-sm font-medium whitespace-pre inline-block group-hover/sidebar:translate-x-1 transition duration-150"
      >
        {link.label}
      </motion.span>
    </NavLink>
  )
}
