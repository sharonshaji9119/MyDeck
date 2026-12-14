import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { RequireAuth } from '../auth/RequireAuth'
import { AppShell } from '../layout/AppShell'
import { authenticatedSession, me, mockFetch } from '../test/fetchMock'
import type { Routes } from '../test/fetchMock'
import { Route, renderWithProviders } from '../test/renderApp'
import { inboxItem } from '../test/step2Data'
import { InboxPage } from './InboxPage'

const routes = (
  <Route element={<RequireAuth />}>
    <Route element={<AppShell />}>
      <Route path="/inbox" element={<InboxPage />} />
    </Route>
  </Route>
)

function setup(extra: Routes) {
  document.cookie = 'csrftoken=t'
  const mocked = mockFetch({
    'GET /_allauth/browser/v1/auth/session': authenticatedSession,
    'GET /api/me/': { body: me },
    ...extra,
  })
  renderWithProviders(routes, '/inbox')
  return mocked
}

describe('InboxPage', () => {
  it('lists items to sort, with links that open in a new tab', async () => {
    setup({
      'GET /api/inbox/': {
        body: [
          inboxItem({ id: 1, text: 'call the bank' }),
          inboxItem({ id: 2, kind: 'link', url: 'https://youtube.com/watch?v=1', text: 'django video' }),
        ],
      },
    })
    const list = await screen.findByRole('list', { name: /inbox items/i })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    expect(within(list).getByText('call the bank')).toBeInTheDocument()
    const link = within(list).getByRole('link', { name: /youtube\.com\/watch/ })
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getByText('INBOX · 2 TO SORT')).toBeInTheDocument()
  })

  it('mark sorted saves the new status', async () => {
    const { calls } = setup({
      'GET /api/inbox/': { body: [inboxItem({ id: 5 })] },
      'PATCH /api/inbox/5/': { body: inboxItem({ id: 5, status: 'sorted' }) },
    })
    await userEvent.click(await screen.findByRole('button', { name: /mark sorted/i }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true))
    const patch = calls.find((c) => c.method === 'PATCH')!
    expect(JSON.parse(patch.init!.body as string)).toEqual({ status: 'sorted' })
  })

  it('delete asks first', async () => {
    const { calls } = setup({
      'GET /api/inbox/': { body: [inboxItem({ id: 5 })] },
      'DELETE /api/inbox/5/': { status: 204 },
    })
    await userEvent.click(await screen.findByRole('button', { name: /delete/i }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    expect(screen.getByText('Delete for good?')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /yes, delete/i }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.url === '/api/inbox/5/')).toBe(true))
  })

  it('shows a friendly empty state', async () => {
    setup({ 'GET /api/inbox/': { body: [] } })
    expect(await screen.findByText(/nothing to sort/i)).toBeInTheDocument()
  })

  it('filters by kind', async () => {
    const { calls } = setup({ 'GET /api/inbox/': { body: [] } })
    await userEvent.click(await screen.findByRole('button', { name: 'Links' }))
    await waitFor(() => expect(calls.some((c) => c.url === '/api/inbox/?status=new&kind=link')).toBe(true))
  })

  it('turns a captured task into a real task', async () => {
    const { calls } = setup({
      'GET /api/inbox/': { body: [inboxItem({ id: 8, kind: 'task', text: 'Renew passport' })] },
      'POST /api/tasks/': { status: 201, body: { id: 1 } },
      'PATCH /api/inbox/8/': { body: inboxItem({ id: 8, kind: 'task', status: 'sorted' }) },
    })
    await userEvent.click(await screen.findByRole('button', { name: /make it a task/i }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH' && c.url === '/api/inbox/8/')).toBe(true))
    const post = calls.find((c) => c.method === 'POST' && c.url === '/api/tasks/')!
    expect(JSON.parse(post.init!.body as string)).toEqual({ title: 'Renew passport', notes: '' })
  })
})
