import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { RequireAuth } from './auth/RequireAuth'
import { WakeGate } from './components/WakeGate'
import { AppShell } from './layout/AppShell'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { LoginPage } from './pages/LoginPage'
import { OverviewPage } from './pages/OverviewPage'
import { SettingsPage } from './pages/SettingsPage'
import { SignupPage } from './pages/SignupPage'
import { ThemeProvider } from './theme/ThemeProvider'

const LATER = ['home', 'inbox', 'apps', 'projects', 'tasks', 'learning', 'activity', 'search'] as const

export default function App() {
  return (
    <ThemeProvider>
      <WakeGate>
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route element={<RequireAuth />}>
                <Route element={<AppShell />}>
                  <Route path="/overview" element={<OverviewPage />} />
                  {LATER.map((id) => (
                    <Route key={id} path={`/${id}`} element={<ComingSoonPage area={id} />} />
                  ))}
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/overview" replace />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </WakeGate>
    </ThemeProvider>
  )
}
