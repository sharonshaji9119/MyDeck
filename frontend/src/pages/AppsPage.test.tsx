import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { RequireAuth } from '../auth/RequireAuth'
import { AppShell } from '../layout/AppShell'
import { authenticatedSession, me, mockFetch } from '../test/fetchMock'
import type { Routes } from '../test/fetchMock'
import { Route, renderWithProviders } from '../test/renderApp'
import { app, folder } from '../test/step2Data'
import { AppsPage } from './AppsPage'

const routes = (
  <Route element={<RequireAuth />}>
    <Route element={<AppShell />}>
      <Route path="/apps" element={<AppsPage />} />
    </Route>
  </Route>
)

function setup(extra: Routes = {}) {
  document.cookie = 'csrftoken=t'
  const mocked = mockFetch({
    'GET /_allauth/browser/v1/auth/session': authenticatedSession,
    'GET /api/me/': { body: me },
    'GET /api/folders/': { body: [folder()] },
    'GET /api/apps/': { body: [app({ id: 3 })] },
    ...extra,
  })
  renderWithProviders(routes, '/apps')
  return mocked
}

const bodyOf = (call: { init?: RequestInit }) => JSON.parse(call.init!.body as string)

describe('AppsPage', () => {
  it('opening an app opens a new tab and counts it', async () => {
    const { calls } = setup({ 'POST /api/apps/3/open/': { body: app({ id: 3, open_count: 4 }) } })
    const link = await screen.findByRole('link', { name: /claude/i })
    expect(link).toHaveAttribute('href', 'https://claude.ai')
    expect(link).toHaveAttribute('target', '_blank')
    link.addEventListener('click', (e) => e.preventDefault())
    await userEvent.click(link)
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url === '/api/apps/3/open/')).toBe(true))
  })

  it('adds a website with https:// and the password warning shown', async () => {
    const { calls } = setup({ 'POST /api/apps/': { status: 201, body: app({ id: 9, name: 'GitHub' }) } })
    await userEvent.click(await screen.findByRole('button', { name: /add app/i }))
    const form = within(screen.getByRole('dialog', { name: /add an app/i }))
    expect(form.getByText(/never put passwords here/i)).toBeInTheDocument()
    await userEvent.type(form.getByLabelText(/^name/i), 'GitHub')
    await userEvent.type(form.getByLabelText(/^address/i), 'github.com')
    await userEvent.selectOptions(form.getByLabelText(/^folder$/i), 'AI tools')
    await userEvent.click(form.getByRole('button', { name: /^add app$/i }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url === '/api/apps/')).toBe(true))
    const body = bodyOf(calls.find((c) => c.method === 'POST' && c.url === '/api/apps/')!)
    expect(body).toMatchObject({ kind: 'website', name: 'GitHub', url: 'https://github.com', folder: 7, pinned: false })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('needs a name', async () => {
    const { calls } = setup()
    await userEvent.click(await screen.findByRole('button', { name: /add app/i }))
    const form = within(screen.getByRole('dialog', { name: /add an app/i }))
    await userEvent.click(form.getByRole('button', { name: /^add app$/i }))
    expect(form.getByRole('alert')).toHaveTextContent('Give it a name.')
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('pin toggles from the card', async () => {
    const { calls } = setup({ 'PATCH /api/apps/3/': { body: app({ id: 3, pinned: true }) } })
    await userEvent.click(await screen.findByRole('button', { name: /pin claude on home/i }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true))
    expect(bodyOf(calls.find((c) => c.method === 'PATCH')!)).toEqual({ pinned: true })
  })

  it('deleting a folder says its apps stay', async () => {
    const { calls } = setup({ 'DELETE /api/folders/7/': { status: 204 } })
    await userEvent.click(await screen.findByRole('button', { name: /ai tools/i }))
    await userEvent.click(screen.getByRole('button', { name: /delete folder/i }))
    expect(screen.getByText(/its apps stay, under no folder/i)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /^delete folder$/i }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.url === '/api/folders/7/')).toBe(true))
  })

  it('shows the server message for a duplicate folder name', async () => {
    setup({ 'POST /api/folders/': { status: 400, body: { name: ['You already have a folder with this name.'] } } })
    await userEvent.click(await screen.findByRole('button', { name: /new folder/i }))
    await userEvent.type(screen.getByLabelText(/folder name/i), 'AI tools')
    await userEvent.click(screen.getByRole('button', { name: /^add folder$/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You already have a folder with this name.')
  })
})
