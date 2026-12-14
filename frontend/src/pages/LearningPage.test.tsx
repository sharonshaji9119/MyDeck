import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { LearningItem } from '../api/learning'
import { RequireAuth } from '../auth/RequireAuth'
import { AppShell } from '../layout/AppShell'
import { authenticatedSession, me, mockFetch } from '../test/fetchMock'
import type { Routes } from '../test/fetchMock'
import { Route, renderWithProviders } from '../test/renderApp'
import { LearningPage } from './LearningPage'

function learning(over: Partial<LearningItem> = {}): LearningItem {
  return {
    id: 1,
    kind: 'word',
    title: 'Idempotent',
    body: 'Same result when repeated',
    url: '',
    language: '',
    topic: null,
    topic_name: null,
    tags: ['http'],
    preview_title: '',
    preview_description: '',
    preview_image: '',
    flashcard: true,
    box: 0,
    next_review: null,
    file_url: null,
    file_name: '',
    file_size: 0,
    file_type: '',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...over,
  }
}

const routes = (
  <Route element={<RequireAuth />}>
    <Route element={<AppShell />}>
      <Route path="/learning" element={<LearningPage />} />
    </Route>
  </Route>
)

function setup(extra: Routes = {}) {
  document.cookie = 'csrftoken=t'
  const mocked = mockFetch({
    'GET /_allauth/browser/v1/auth/session': authenticatedSession,
    'GET /api/me/': { body: me },
    'GET /api/topics/': { body: [{ id: 3, name: 'Django', item_count: 1 }] },
    'GET /api/tags/': { body: [{ id: 1, name: 'http', item_count: 1 }] },
    'GET /api/learning/review/': { body: [learning()] },
    'GET /api/learning/': {
      body: [
        learning(),
        learning({ id: 2, kind: 'video', title: 'ORM talk', url: 'https://youtube.com/watch?v=abcdefgh', preview_image: 'https://i.ytimg.com/vi/abcdefgh/hqdefault.jpg', flashcard: false, tags: [] }),
        learning({ id: 3, kind: 'code', title: 'Query', body: 'User.objects.all()', language: 'Python', flashcard: false, tags: [] }),
      ],
    },
    ...extra,
  })
  renderWithProviders(routes, '/learning')
  return mocked
}

describe('LearningPage', () => {
  it('shows items of different kinds and the cards to review', async () => {
    setup()
    const list = await screen.findByRole('list', { name: 'Learning items' })
    expect(within(list).getByText('Idempotent')).toBeInTheDocument()
    expect(within(list).getByRole('link', { name: 'ORM talk' })).toHaveAttribute('href', 'https://youtube.com/watch?v=abcdefgh')
    expect(within(list).getByText('User.objects.all()')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /review cards \(1\)/i })).toBeEnabled()
  })

  it('filters by topic, type and tag', async () => {
    const { calls } = setup()
    await userEvent.click(await screen.findByRole('button', { name: /django/i }))
    await waitFor(() => expect(calls.some((c) => c.url === '/api/learning/?topic=3')).toBe(true))
    await userEvent.click(screen.getByRole('button', { name: 'Videos' }))
    await waitFor(() => expect(calls.some((c) => c.url === '/api/learning/?topic=3&kind=video')).toBe(true))
    await userEvent.click(screen.getAllByRole('button', { name: '#http' })[0])
    await waitFor(() => expect(calls.some((c) => c.url.includes('tag=http'))).toBe(true))
  })

  it('adds a word with tags as a flashcard', async () => {
    const { calls } = setup({ 'POST /api/learning/': { status: 201, body: learning({ id: 9 }) } })
    await userEvent.click(await screen.findByRole('button', { name: /^add$/i }))
    const form = within(screen.getByRole('dialog', { name: /add to learning/i }))
    await userEvent.type(form.getByLabelText(/^word/i), 'Latency')
    await userEvent.type(form.getByLabelText(/^meaning/i), 'Delay before a response')
    await userEvent.type(form.getByLabelText(/tags/i), 'networking, #perf')
    expect(form.getByLabelText(/use as a flashcard/i)).toBeChecked()
    await userEvent.click(form.getByRole('button', { name: /^add$/i }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
    const body = JSON.parse(calls.find((c) => c.method === 'POST')!.init!.body as string)
    expect(body).toMatchObject({ kind: 'word', title: 'Latency', body: 'Delay before a response', flashcard: true, tags: ['networking', '#perf'] })
  })

  it('a video needs its link', async () => {
    setup()
    await userEvent.click(await screen.findByRole('button', { name: /^add$/i }))
    const form = within(screen.getByRole('dialog', { name: /add to learning/i }))
    await userEvent.click(form.getByRole('button', { name: 'Video' }))
    await userEvent.type(form.getByLabelText(/^title/i), 'Talk')
    await userEvent.click(form.getByRole('button', { name: /^add$/i }))
    expect(form.getByRole('alert')).toHaveTextContent('Add the link’s address.')
  })

  it('reviews a flashcard: flip, then I knew it', async () => {
    const { calls } = setup({ 'POST /api/learning/1/review/': { body: learning({ box: 1 }) } })
    await userEvent.click(await screen.findByRole('button', { name: /review cards \(1\)/i }))
    const panel = within(screen.getByRole('dialog', { name: /card 1 of 1/i }))
    await userEvent.click(panel.getByRole('button', { name: /show the answer/i }))
    expect(panel.getByText('Same result when repeated')).toBeInTheDocument()
    await userEvent.click(panel.getByRole('button', { name: /i knew it/i }))
    expect(await screen.findByRole('dialog', { name: /all done/i })).toHaveTextContent('1/1')
    const post = calls.find((c) => c.method === 'POST')!
    expect(post.url.startsWith('/api/learning/1/review/?tz=')).toBe(true)
    expect(JSON.parse(post.init!.body as string)).toEqual({ knew: true })
  })
})
