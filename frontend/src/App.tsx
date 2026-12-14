import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { makeQueryClient } from './api/queryClient'
import { AuthProvider } from './auth/AuthProvider'
import { RequireAuth } from './auth/RequireAuth'
import { WakeGate } from './components/WakeGate'
import { AppShell } from './layout/AppShell'
import { ActivityPage } from './pages/ActivityPage'
import { AppsPage } from './pages/AppsPage'
import { HomePage } from './pages/HomePage'
import { InboxPage } from './pages/InboxPage'
import { LearningPage } from './pages/LearningPage'
import { LoginPage } from './pages/LoginPage'
import { OverviewPage } from './pages/OverviewPage'
import { ProjectDetailPage } from './pages/ProjectDetailPage'
import { ProjectsPage } from './pages/ProjectsPage'
import { TasksPage } from './pages/TasksPage'
import { SettingsPage } from './pages/SettingsPage'
import { SearchPage } from './pages/SearchPage'
import { SharePage } from './pages/SharePage'
import { ChooseNewPasswordPage, ForgotPasswordPage } from './pages/PasswordResetPage'
import { SignupPage } from './pages/SignupPage'
import { ThemeProvider } from './theme/ThemeProvider'
import { clearOfflineData } from './pwa'
import { cancelNativeReminders } from './native'

const queryClient = makeQueryClient()
const forgetCachedData = () => {
  queryClient.clear()
  clearOfflineData()
  void cancelNativeReminders()
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <WakeGate>
          <BrowserRouter>
            <AuthProvider onSignedOut={forgetCachedData}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/account/password/reset" element={<ForgotPasswordPage />} />
                <Route path="/account/password/reset/key/:key" element={<ChooseNewPasswordPage />} />
                <Route element={<RequireAuth />}>
                  <Route element={<AppShell />}>
                    <Route path="/overview" element={<OverviewPage />} />
                    <Route path="/home" element={<HomePage />} />
                    <Route path="/inbox" element={<InboxPage />} />
                    <Route path="/apps" element={<AppsPage />} />
                    <Route path="/projects" element={<ProjectsPage />} />
                    <Route path="/projects/:id" element={<ProjectDetailPage />} />
                    <Route path="/tasks" element={<TasksPage />} />
                    <Route path="/learning" element={<LearningPage />} />
                    <Route path="/activity" element={<ActivityPage />} />
                    <Route path="/search" element={<SearchPage />} />
                    <Route path="/share" element={<SharePage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                  </Route>
                </Route>
                <Route path="*" element={<Navigate to="/overview" replace />} />
              </Routes>
            </AuthProvider>
          </BrowserRouter>
        </WakeGate>
      </ThemeProvider>
    </QueryClientProvider>
  )
}
