import { NavLink } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  Bot,
  LayoutDashboard,
  Radio,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'

const NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/farmers', label: 'Farmers', icon: Users },
  { to: '/livestock', label: 'Livestock & Flocks', icon: Activity },
  { to: '/alerts', label: 'Alert Center', icon: AlertTriangle },
  { to: '/agent', label: 'AI Agent', icon: Bot },
  { to: '/models', label: 'AI Models', icon: BrainCircuit },
]

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-sm">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">
                HerdSense AI
              </h1>
              <p className="text-[11px] font-medium text-emerald-700">
                IoT Health Surveillance
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Local Mode Status Card */}
        <div className="p-4 m-3 rounded-xl bg-slate-50 border border-slate-200">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <Radio className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
            Local Prototype Mode
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
            SQLite + Per-species Isolation Forest running 100% locally. No cloud or paid APIs required.
          </p>
          <div className="mt-2.5 pt-2.5 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
            <span>Species</span>
            <span className="font-semibold text-slate-700">4 Active</span>
          </div>
        </div>
      </aside>
    </>
  )
}
