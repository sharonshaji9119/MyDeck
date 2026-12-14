import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { RequireAuth } from '../auth/RequireAuth'
import { InboxPage } from '../pages/InboxPage'
import { SettingsPage } from '../pages/SettingsPage'
import { SharePage } from '../pages/SharePage'
import { authenticatedSession, me, mockFetch } from '../test/fetchMock'
import type { Routes } from '../test/fetchMock'
import { Route, renderWithProviders } from '../test/renderApp'
import { task } from '../test/step2Data'
import { AppShell } from './AppShell'

const routes = (
  <Route element={<RequireAuth />}>
    <Route element={<AppShell />}>
      <Route path="/inbox" element={<InboxPage />} />
      <Route path="/share" element={<SharePage />} />
      <Route path="/settings" element={<SettingsPage />} />
    </Route>
  </Route>
)

function setup(path: string, extra: Routes = {}) {
  document.cookie = 'csrftoken=t'
  localStorage.removeItem('mydeck.reminded')
  const mocked = mockFetch({
    'GET /_allauth/browser/v1/auth/session': authenticatedSession,
    'GET /api/me/': { body: me },
    'GET /api/inbox/': { body: [] },
    'GET /api/tasks/': { body: [] },
    ...extra,
  })
  renderWithProviders(routes, path)
  return mocked
}

describe('Phone Share menu', () => {
  it('a shared link opens Capture as a Link, over the Inbox', async () => {
    setup('/share?title=Great%20talk&text=https%3A%2F%2Fyoutu.be%2Fabc')
    const dialog = await screen.findByRole('dialog', { name: /drop it here/i })
    expect(within(dialog).getByRole('button', { name: 'Link' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(dialog).getByLabelText(/address/i)).toHaveValue('https://youtu.be/abc')
    expect(within(dialog).getByLabelText(/note \(optional\)/i)).toHaveValue('Great talk')
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/inbox$/))
  })

  it('shared text stays a note', async () => {
    setup('/share?text=Buy%20milk')
    const dialog = await screen.findByRole('dialog', { name: /drop it here/i })
    expect(within(dialog).getByLabelText(/your note/i)).toHaveValue('Buy milk')
  })

  it('the Capture shortcut opens the panel', async () => {
    setup('/inbox?capture=1')
    expect(await screen.findByRole('dialog', { name: /drop it here/i })).toBeInTheDocument()
  })
})

describe('Reminders', () => {
  it('a due reminder pops up inside the app when notifications are off', async () => {
    const past = new Date(Date.now() - 60_000).toISOString()
    const { calls } = setup('/inbox', { 'GET /api/tasks/': { body: [task({ id: 5, title: 'Pay rent', remind_at: past })] } })
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Pay rent')
    expect(calls.some((c) => c.url === '/api/tasks/?reminders=upcoming')).toBe(true)
    await userEvent.click(within(alert).getByRole('button', { name: /dismiss reminder for pay rent/i }))
    expect(screen.queryByText('Pay rent')).not.toBeInTheDocument()
    expect(localStorage.getItem('mydeck.reminded')).toContain(`5@${past}`)
  })

  it('a reminder already shown does not pop up again', async () => {
    const past = new Date(Date.now() - 60_000).toISOString()
    localStorage.setItem('mydeck.reminded', JSON.stringify([`5@${past}`]))
    document.cookie = 'csrftoken=t'
    mockFetch({
      'GET /_allauth/browser/v1/auth/session': authenticatedSession,
      'GET /api/me/': { body: me },
      'GET /api/inbox/': { body: [] },
      'GET /api/tasks/': { body: [task({ id: 5, title: 'Pay rent', remind_at: past })] },
    })
    renderWithProviders(routes, '/inbox')
    await screen.findByRole('heading', { name: /inbox/i, level: 1 })
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByText('Pay rent')).not.toBeInTheDocument()
  })
})

describe('Offline', () => {
  it('shows a plain offline note', async () => {
    setup('/inbox')
    await screen.findByRole('heading', { name: /inbox/i, level: 1 })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    act(() => {
      window.dispatchEvent(new Event('offline'))
    })
    expect(await screen.findByText(/you’re offline/i)).toBeInTheDocument()
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    act(() => {
      window.dispatchEvent(new Event('online'))
    })
    await waitFor(() => expect(screen.queryByText(/you’re offline/i)).not.toBeInTheDocument())
  })
})

describe('Settings: phone and reminders', () => {
  it('explains how to install and that the APK comes once online', async () => {
    setup('/settings#phone')
    const phone = await screen.findByRole('region', { name: /phone and install/i })
    expect(within(phone).getByText(/add to home screen/i)).toBeInTheDocument()
    expect(within(phone).getByText(/after that/i)).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /reminders/i })).toHaveTextContent(/can’t show notifications/i)
  })
})

describe('Settings: backup', () => {
  it('downloads from one link and restores by adding', async () => {
    const { calls } = setup('/settings', { 'POST /api/backup/restore/': { body: { total: 12, mode: 'add', restored: {} } } })
    const backup = await screen.findByRole('region', { name: /backup/i })
    expect(within(backup).getByRole('link', { name: /download backup/i })).toHaveAttribute('href', '/api/backup/')
    await userEvent.upload(within(backup).getByLabelText('Choose a backup file'), new File(['zip'], 'mydeck-backup.zip', { type: 'application/zip' }))
    await userEvent.click(within(backup).getByRole('button', { name: /add to my data/i }))
    expect(await within(backup).findByRole('status')).toHaveTextContent('12 things restored.')
    const form = calls.find((c) => c.url === '/api/backup/restore/')!.init!.body as FormData
    expect(form.get('mode')).toBe('add')
    expect((form.get('file') as File).name).toBe('mydeck-backup.zip')
  })

  it('replacing everything asks first', async () => {
    const { calls } = setup('/settings', { 'POST /api/backup/restore/': { body: { total: 3, mode: 'replace', restored: {} } } })
    const backup = await screen.findByRole('region', { name: /backup/i })
    await userEvent.upload(within(backup).getByLabelText('Choose a backup file'), new File(['zip'], 'b.zip'))
    await userEvent.click(within(backup).getByRole('button', { name: /^replace everything$/i }))
    expect(calls.some((c) => c.url === '/api/backup/restore/')).toBe(false)
    expect(within(backup).getByText(/what you saved after it will be gone/i)).toBeInTheDocument()
    await userEvent.click(within(backup).getByRole('button', { name: /^replace everything$/i }))
    expect(await within(backup).findByRole('status')).toHaveTextContent('replacing what was there')
    expect((calls.find((c) => c.url === '/api/backup/restore/')!.init!.body as FormData).get('mode')).toBe('replace')
  })
})
