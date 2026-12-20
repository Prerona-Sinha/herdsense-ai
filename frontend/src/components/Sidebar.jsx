import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  Bot,
  LayoutDashboard,
  Radio,
  ShieldCheck,
  Store,
  Users,
} from 'lucide-react'
import { motion } from 'framer-motion'
import { DesktopSidebar, MobileSidebar, SidebarLink, SidebarProvider, useSidebar } from './AnimatedSidebar.jsx'

const NAV_ITEMS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { href: '/farmers', label: 'Farmers', icon: Users },
  { href: '/livestock', label: 'Livestock & Flocks', icon: Activity },
  { href: '/alerts', label: 'Alert Center', icon: AlertTriangle },
  { href: '/agent', label: 'AI Agent', icon: Bot },
  { href: '/models', label: 'AI Models', icon: BrainCircuit },
  { href: '/sales', label: 'Sales Dashboard', icon: Store },
]

function Brand() {
  const { open, animate } = useSidebar()
  const show = !animate || open
  return (
    <div className="flex items-center gap-3 px-1 py-1">
      <div className="w-9 h-9 shrink-0 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-sm">
        <ShieldCheck className="w-5 h-5" />
      </div>
      <motion.div animate={{ display: show ? 'block' : 'none', opacity: show ? 1 : 0 }} className="whitespace-pre">
        <p className="text-base font-bold text-slate-900 leading-tight">HerdSense AI</p>
        <p className="text-[11px] font-medium text-emerald-700">IoT Health Surveillance</p>
      </motion.div>
    </div>
  )
}

function Footer() {
  const { open, animate } = useSidebar()
  const show = !animate || open
  return (
    <div className="flex items-center gap-3 px-2.5 py-2 text-slate-600">
      <Radio className="w-5 h-5 shrink-0 text-emerald-600 animate-pulse" />
      <motion.span animate={{ display: show ? 'inline-block' : 'none', opacity: show ? 1 : 0 }} className="text-xs font-medium whitespace-pre">
        Live data from Supabase
      </motion.span>
    </div>
  )
}

function Content({ onNavigate }) {
  return (
    <div className="flex flex-1 flex-col justify-between gap-6 overflow-y-auto overflow-x-hidden">
      <div className="flex flex-col gap-6">
        <Brand />
        <nav className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ icon: Icon, ...rest }) => (
            <SidebarLink key={rest.href} link={{ ...rest, icon: <Icon className="w-5 h-5" /> }} onClick={onNavigate} />
          ))}
        </nav>
      </div>
      <Footer />
    </div>
  )
}

export default function Sidebar({ open, onClose }) {
  return (
    <>
      <SidebarProvider>
        <DesktopSidebar className="bg-white/80 backdrop-blur-md border-r border-white/60 shadow-lg relative z-20">
          <Content />
        </DesktopSidebar>
      </SidebarProvider>

      <MobileSidebar open={open} onClose={onClose}>
        <SidebarProvider open={true} setOpen={() => {}} animate={false}>
          <Content onNavigate={onClose} />
        </SidebarProvider>
      </MobileSidebar>
    </>
  )
}
