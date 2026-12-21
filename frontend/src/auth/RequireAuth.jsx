import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext.jsx'

function Splash() {
  return (
    <div className='min-h-screen flex items-center justify-center bg-slate-900 text-white text-lg'>
      Loading...
    </div>
  )
}

export function RequireAuth({ children }) {
  const { session, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Splash />
  if (!session) return <Navigate to='/welcome' replace state={{ from: location }} />
  return children
}

export function RequireRole({ roles, children }) {
  const { session, profile, loading, profileLoading } = useAuth()
  const location = useLocation()
  if (loading || (session && profileLoading)) return <Splash />
  if (!session) return <Navigate to='/welcome' replace state={{ from: location }} />
  if (!profile || !roles.includes(profile.role)) return <Navigate to='/farmer' replace />
  return children
}
