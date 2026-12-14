import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './AuthProvider'
import { Splash } from '../components/Splash'

/** Pages inside this need a login; otherwise go to /login and come back after. */
export function RequireAuth() {
  const { status, signedOut } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <Splash />
  if (status === 'anonymous') {
    if (signedOut) return <Navigate to="/login" replace />
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  return <Outlet />
}
