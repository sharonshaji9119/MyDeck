import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RequireAuth } from '../auth/RequireAuth'
import { AppShell } from '../layout/AppShell'
import { authenticatedSession, me, mockFetch } from '../test/fetchMock'
import { Route, renderWithProviders } from '../test/renderApp'
import { app, home, inboxItem, task } from '../test/step2Data'
import { HomePage } from './HomePage'
import { OverviewPage } from './OverviewPage'

const routes = (
  <Route element={<RequireAuth />}>
    <Route element={<AppShell />}>
      <Route path="/home" element={<HomePage />} />
      <Route path="/overview" element={<OverviewPage />} />
    </Route>
  </Route>
)

function setup(summary = home(), path = '/home') {
  mockFetch({
    'GET /_allauth/browser/v1/auth/session': authenticatedSession,
    'GET /api/me/': { body: me },
    'GET /api/home/': { body: summary },
  })
  renderWithProviders(routes, path)
}

describe('HomePage', () => {
  it('shows the numbers, pinned apps and recent inbox', async () => {
    setup(
      home({
        inbox_new: 4,
        tasks_due_today: 2,
        today_tasks: [task({ title: 'Call the bank', due_date: '2026-12-14' })],
        projects: [{ id: 4, name: 'MyDeck', description: '', status: 'active', progress: 30, tech: 'React', updated_at: new Date().toISOString(), open_tasks: 1 }],
        captured_this_week: 6,
        apps_saved: 12,
        app_opens_this_week: 30,
        pinned_apps: [app({ name: 'Gmail', url: 'https://mail.google.com' })],
        recent_inbox: [inboxItem({ text: 'idea for portfolio', kind: 'idea' })],
      }),
    )
    const toSort = await screen.findByRole('link', { name: /to sort/i })
    await within(toSort).findByText('4', {}, { timeout: 3000 })
    expect(toSort).toHaveAttribute('href', '/inbox')
    expect(screen.getByRole('link', { name: /due today/i })).toHaveAttribute('href', '/tasks')
    expect(screen.getByText('Call the bank')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /^mydeck/i })).toHaveAttribute('href', '/projects/4')
    expect(await screen.findByText('idea for portfolio')).toBeInTheDocument()
    const pinned = screen.getByRole('list', { name: /pinned apps/i })
    expect(within(pinned).getByRole('link', { name: /gmail/i })).toHaveAttribute('href', 'https://mail.google.com')
    expect(screen.getByRole('img', { name: /per day/i })).toBeInTheDocument()
  })

  it('shows friendly empty states for a new account', async () => {
    setup()
    expect(await screen.findByText(/no pinned apps yet/i)).toBeInTheDocument()
    expect(screen.getByText(/nothing to sort/i)).toBeInTheDocument()
    expect(screen.getByText(/nothing due today/i)).toBeInTheDocument()
    expect(screen.getByText(/no projects yet/i)).toBeInTheDocument()
  })
})

describe('OverviewPage with live numbers', () => {
  it('shows the inbox count and drops the step 2 chip', async () => {
    setup(home({ inbox_new: 5, apps_saved: 2 }), '/overview')
    const areas = await screen.findByRole('list', { name: /areas/i })
    const inbox = within(areas).getByRole('link', { name: /^inbox/i })
    await within(inbox).findByText('5', {}, { timeout: 3000 })
    expect(within(inbox).queryByText(/arrives in step/i)).not.toBeInTheDocument()
    expect(within(within(areas).getByRole('link', { name: /^activity/i })).getByText(/arrives in step 5/i)).toBeInTheDocument()
  })
})
