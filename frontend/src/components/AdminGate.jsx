import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../auth/AuthContext.jsx'

// Shows its children only to a signed-in admin; otherwise explains what to do.
export default function AdminGate({ children }) {
  const { session, profile, loading, profileLoading } = useAuth()

  if (loading || profileLoading) return <p className="text-slate-500">Loading...</p>
  if (!supabase) return <p className="text-slate-600">Supabase is not configured. Add the URL and publishable key to frontend/.env and restart the frontend.</p>
  if (!session || profile?.role !== 'admin') {
    return (
      <div className="max-w-xl rounded-2xl bg-white border border-slate-200 p-6">
        <h2 className="text-xl font-bold text-slate-900">Admin login required</h2>
        <p className="mt-2 text-slate-600">Log in with the admin phone number on the farmer screen, then open this page again.</p>
        <Link to="/" className="inline-block mt-4 px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold">Go to login</Link>
      </div>
    )
  }
  return children
}
