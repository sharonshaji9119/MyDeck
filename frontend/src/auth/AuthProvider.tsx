import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { getSession, logout } from '../api/allauth'
import { getMe } from '../api/me'
import type { Me } from '../api/me'
import { useTheme } from '../theme/ThemeProvider'

export type AuthStatus = 'loading' | 'anonymous' | 'authenticated'

type AuthApi = {
  status: AuthStatus
  user: Me | null
  /** True right after "Log out", so we show a plain login page (no "come back to" link). */
  signedOut: boolean
  /** Ask the server who is logged in (after login, sign-up, or on start). */
  refresh: () => Promise<void>
  signOut: () => Promise<void>
  setUser: (user: Me) => void
}

const AuthContext = createContext<AuthApi | null>(null)

type Props = {
  children: ReactNode
  /** Called after logging out, e.g. to forget cached data. */
  onSignedOut?: () => void
}

export function AuthProvider({ children, onSignedOut }: Props) {
  const { applyLook } = useTheme()
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [user, setUserState] = useState<Me | null>(null)
  const [signedOut, setSignedOut] = useState(false)

  const setUser = useCallback(
    (me: Me) => {
      setUserState(me)
      applyLook({ theme: me.theme, palette: me.palette })
    },
    [applyLook],
  )

  const refresh = useCallback(async () => {
    try {
      if (await getSession()) {
        setUser(await getMe())
        setSignedOut(false)
        setStatus('authenticated')
        return
      }
      // The server says nobody is logged in (e.g. the login ran out): forget the
      // last person's saved copy before someone else signs in on this device.
      onSignedOut?.()
    } catch {
      // Treat an unreadable session as logged out; the login page explains errors.
    }
    setUserState(null)
    setStatus('anonymous')
  }, [setUser, onSignedOut])

  const signOut = useCallback(async () => {
    try {
      await logout()
    } finally {
      setUserState(null)
      setSignedOut(true)
      setStatus('anonymous')
      onSignedOut?.()
    }
  }, [onSignedOut])

  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const api = useMemo(
    () => ({ status, user, signedOut, refresh, signOut, setUser }),
    [status, user, signedOut, refresh, signOut, setUser],
  )
  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthApi {
  const api = useContext(AuthContext)
  if (!api) throw new Error('useAuth must be used inside <AuthProvider>')
  return api
}

/** Only allow "next" addresses inside MyDeck (no jumping to other sites). */
// eslint-disable-next-line react-refresh/only-export-components
export function safeNext(next: string | null, fallback = '/overview'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback
  return next
}
