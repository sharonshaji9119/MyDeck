import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { authenticatedSession, me, mockFetch } from '../test/fetchMock'
import { Route, renderWithProviders } from '../test/renderApp'
import { RequireAuth } from '../auth/RequireAuth'
import { OverviewPage } from '../pages/OverviewPage'
import { SettingsPage } from '../pages/SettingsPage'
import { ComingSoonPage } from '../pages/ComingSoonPage'
import { AppShell } from './AppShell'

const routes = (
  <>
    <Route path="/login" element={<p>login page</p>} />
    <Route element={<RequireAuth />}>
      <Route element={<AppShell />}>
        <Route path="/overview" element={<OverviewPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/tasks" element={<ComingSoonPage area="tasks" />} />
        <Route path="/search" element={<ComingSoonPage area="search" />} />
      </Route>
    </Route>
  </>
)

const loggedIn = (extra = {}) =>
  mockFetch({
    'GET /_allauth/browser/v1/auth/session': authenticatedSession,
    'GET /api/me/': { body: me },
    ...extra,
  })

describe('AppShell', () => {
  it('marks the active page', async () => {
    loggedIn()
    renderWithProviders(routes, '/overview')
    const nav = await screen.findByRole('navigation', { name: /main/i })
    expect(within(nav).getByRole('link', { name: /overview/i })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: /tasks/i })).not.toHaveAttribute('aria-current')
  })

  it('theme button switches and saves the look', async () => {
    document.cookie = 'csrftoken=t'
    const { calls } = loggedIn({ 'PATCH /api/me/': { body: { ...me, theme: 'light' } } })
    renderWithProviders(routes, '/overview')
    await userEvent.click(await screen.findByRole('button', { name: /switch to light theme/i }))
    expect(document.documentElement.dataset.theme).toBe('light')
    const patch = calls.find((c) => c.method === 'PATCH')
    expect(JSON.parse(patch!.init!.body as string)).toEqual({ theme: 'light', palette: 'coral' })
  })

  it('search box goes to the search page', async () => {
    loggedIn()
    renderWithProviders(routes, '/overview')
    await userEvent.type(await screen.findByRole('searchbox'), 'django{enter}')
    expect(screen.getByTestId('location')).toHaveTextContent('/search?q=django')
  })

  it('log out returns to login', async () => {
    document.cookie = 'csrftoken=t'
    loggedIn({ 'DELETE /_allauth/browser/v1/auth/session': { status: 401, body: {} } })
    renderWithProviders(routes, '/overview')
    await userEvent.click(await screen.findByRole('button', { name: /log out/i }))
    expect(await screen.findByText('login page')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/login$/)
  })
})

describe('OverviewPage', () => {
  it('shows six area tiles', async () => {
    loggedIn()
    renderWithProviders(routes, '/overview')
    const tiles = await screen.findByRole('list', { name: /areas/i })
    const names = within(tiles).getAllByRole('link').map((a) => a.getAttribute('data-area'))
    expect(names).toEqual(['projects', 'tasks', 'learning', 'apps', 'inbox', 'activity'])
  })
})

describe('ComingSoonPage', () => {
  it('names the step that brings the area', async () => {
    loggedIn()
    renderWithProviders(routes, '/tasks')
    expect(await screen.findByRole('heading', { name: /tasks is on its way/i })).toBeInTheDocument()
    expect(screen.getByText(/arrives in step 3 of the build/i)).toBeInTheDocument()
  })
})

describe('SettingsPage', () => {
  it('palette picker saves', async () => {
    document.cookie = 'csrftoken=t'
    const { calls } = loggedIn({ 'PATCH /api/me/': { body: { ...me, palette: 'violet' } } })
    renderWithProviders(routes, '/settings')
    await userEvent.click(await screen.findByRole('radio', { name: /violet/i }))
    expect(document.documentElement.dataset.palette).toBe('violet')
    const patch = calls.find((c) => c.method === 'PATCH')
    expect(JSON.parse(patch!.init!.body as string)).toEqual({ theme: 'dark', palette: 'violet' })
  })

  it('saves the display name', async () => {
    document.cookie = 'csrftoken=t'
    const { calls } = loggedIn({ 'PATCH /api/me/': { body: { ...me, display_name: 'Sam' } } })
    renderWithProviders(routes, '/settings')
    const input = await screen.findByLabelText(/display name/i)
    await userEvent.type(input, 'Sam')
    await userEvent.click(screen.getByRole('button', { name: /save name/i }))
    expect(await screen.findByText(/saved/i)).toBeInTheDocument()
    const patch = calls.find((c) => c.method === 'PATCH')
    expect(JSON.parse(patch!.init!.body as string)).toEqual({ display_name: 'Sam' })
  })
})
