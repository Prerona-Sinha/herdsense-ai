import { useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import Sidebar from './components/Sidebar.jsx'
import CloudShader from './components/CloudShader.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Livestock from './pages/Livestock.jsx'
import AnimalDetail from './pages/AnimalDetail.jsx'
import Alerts from './pages/Alerts.jsx'
import Models from './pages/Models.jsx'
import AdminFarmers from './pages/AdminFarmers.jsx'
import AgentActivity from './pages/AgentActivity.jsx'
import SalesDashboard from './pages/SalesDashboard.tsx'
import Welcome from './pages/farmer/Welcome.jsx'
import FarmerHome from './pages/farmer/FarmerHome.jsx'
import { RequireAuth, RequireRole } from './auth/RequireAuth.jsx'
import { Menu, Radio } from 'lucide-react'

// Set VITE_ENFORCE_ADMIN_AUTH=true to require an admin login for the existing dashboard.
const ENFORCE_ADMIN_AUTH = import.meta.env.VITE_ENFORCE_ADMIN_AUTH === 'true'

function AdminShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="relative min-h-screen flex">
      {/* Animated sky behind the whole admin area */}
      <CloudShader className="fixed inset-0 z-0 h-full w-full overflow-hidden" speed={1} count={6} />

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        {/* Top mobile/compact header */}
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-bold text-slate-900 tracking-tight">HerdSense AI</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Local Live
          </span>
        </header>

        <main className="flex-1 p-3 sm:p-5 lg:p-6 max-w-[1440px] w-full mx-auto">
          <div className="rounded-3xl bg-white/70 backdrop-blur-md border border-white/60 shadow-lg p-4 sm:p-6 lg:p-8">
            <Routes>
              <Route path="/admin" element={<Dashboard />} />
              <Route path="/farmers" element={<AdminFarmers />} />
              <Route path="/livestock" element={<Livestock />} />
              <Route path="/livestock/:id" element={<AnimalDetail />} />
              <Route path="/alerts" element={<Alerts />} />
              <Route path="/agent" element={<AgentActivity />} />
              <Route path="/models" element={<Models />} />
              <Route path="/sales" element={<SalesDashboard />} />
            </Routes>
          </div>
        </main>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      {/* Farmer-first: the home page is the dialpad welcome screen. */}
      <Route path="/" element={<Welcome />} />
      <Route path="/welcome" element={<Welcome />} />
      <Route
        path="/farmer"
        element={
          <RequireAuth>
            <FarmerHome />
          </RequireAuth>
        }
      />
      <Route
        path="/*"
        element={
          ENFORCE_ADMIN_AUTH ? (
            <RequireRole roles={['admin']}>
              <AdminShell />
            </RequireRole>
          ) : (
            <AdminShell />
          )
        }
      />
    </Routes>
  )
}
