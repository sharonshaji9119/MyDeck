import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Activity } from '../api/activity'
import { RequireAuth } from '../auth/RequireAuth'
import { AppShell } from '../layout/AppShell'
import { authenticatedSession, me, mockFetch } from '../test/fetchMock'
import type { Routes } from '../test/fetchMock'
import { Route, renderWithProviders } from '../test/renderApp'
import { project, task } from '../test/step2Data'
import { ActivityPage } from './ActivityPage'
import { ProjectDetailPage } from './ProjectDetailPage'
import { SearchPage } from './SearchPage'

const routes = (
  <Route element={<RequireAuth />}>
    <Route element={<AppShell />}>
      <Route path="/activity" element={<ActivityPage />} />
      <Route path="/search" element={<SearchPage />} />
      <Route path="/projects/:id" element={<ProjectDetailPage />} />
    </Route>
  </Route>
)

const day = (date: string, n = 0) => ({ date, tasks_completed: n, focus_minutes: n * 30, learning_added: 0, apps_opened: n })

const activity = (range = 7): Activity => ({
  range: range as Activity['range'],
  from: '2026-12-08',
  to: '2026-12-14',
  kpis: {
    tasks_completed: { value: 5, previous: 3 },
    focus_minutes: { value: 125, previous: 125 },
    learning_added: { value: 1, previous: 4 },
    apps_opened: { value: 9, previous: 0 },
  },
  daily: Array.from({ length: range }, (_, i) => day(`2026-12-${String(i + 1).padStart(2, '0')}`, i % 3)),
  time_by_project: [
    { id: 4, name: 'MyDeck', minutes: 125 },
    { id: 5, name: 'Portfolio', minutes: 30 },
  ],
  top_apps: [{ id: 1, name: 'Claude', url: 'https://claude.ai', opens: 9 }],
  streak: { current: 3, best: 6 },
})

function setup(path: string, extra: Routes = {}) {
  document.cookie = 'csrftoken=t'
  const mocked = mockFetch({
    'GET /_allauth/browser/v1/auth/session': authenticatedSession,
    'GET /api/me/': { body: me },
    'GET /api/activity/': (_init, url) => ({ body: activity(Number(new URL(url, 'http://x').searchParams.get('range'))) }),
    ...extra,
  })
  renderWithProviders(routes, path)
  return mocked
}

describe('ActivityPage', () => {
  it('shows the four numbers with change, time by project, apps and streak', async () => {
    setup('/activity')
    expect(await screen.findByText('Tasks completed')).toBeInTheDocument()
    expect(screen.getByText('2 more than the period before')).toBeInTheDocument()
    expect(screen.getByText('Same as the period before')).toBeInTheDocument()
    expect(screen.getByText('3 less than the period before')).toBeInTheDocument()
    expect(screen.getAllByText('2h 5m').length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: /time by project/i }).closest('section')).toHaveTextContent('Portfolio30m')
    expect(screen.getByRole('heading', { name: /most-opened apps/i }).closest('section')).toHaveTextContent('Claude9×')
    expect(screen.getByRole('heading', { name: /learning streak/i }).closest('section')).toHaveTextContent('Best this year: 6')
  })

  it('switching the range asks for 30 days and updates the CSV link', async () => {
    const { calls } = setup('/activity')
    await userEvent.click(await screen.findByRole('button', { name: 'Last 30 days' }))
    await waitFor(() => expect(calls.some((c) => c.url.startsWith('/api/activity/?range=30&tz='))).toBe(true))
    expect(screen.getByRole('link', { name: /export csv/i }).getAttribute('href')).toMatch(/^\/api\/activity\/export\/\?range=30&tz=/)
    expect(await screen.findByText(/ACTIVITY · LAST 30 DAYS/)).toBeInTheDocument()
  })
})

describe('SearchPage', () => {
  const result = {
    q: 'django',
    total: 2,
    groups: [
      { kind: 'project', label: 'Projects', items: [{ id: 4, title: 'Django site', snippet: 'built with django', to: '/projects/4' }] },
      { kind: 'learning', label: 'Learning', items: [{ id: 7, title: 'Notes.pdf', snippet: '…the django orm…', in_file: true, file_url: '/api/files/learning/7/', to: '/learning' }] },
    ],
  }

  it('reads ?q= and groups the results', async () => {
    const { calls } = setup('/search?q=django', { 'GET /api/search/': { body: result } })
    const projects = await screen.findByRole('region', { name: /projects/i })
    expect(within(projects).getByRole('link', { name: /django site/i })).toHaveAttribute('href', '/projects/4')
    expect(within(projects).getAllByText('django', { selector: 'mark' }).length).toBeGreaterThan(0)
    const learning = screen.getByRole('region', { name: /learning/i })
    expect(within(learning).getByText('FOUND INSIDE THE FILE')).toBeInTheDocument()
    expect(within(learning).getByRole('link', { name: /open file/i })).toHaveAttribute('href', '/api/files/learning/7/')
    expect(calls.some((c) => c.url === '/api/search/?q=django')).toBe(true)
    expect(screen.getByText(/SEARCH · 2 FOUND/)).toBeInTheDocument()
  })

  it('says plainly when nothing is found', async () => {
    setup('/search?q=zzz', { 'GET /api/search/': { body: { q: 'zzz', total: 0, groups: [] } } })
    expect(await screen.findByText(/nothing found for “zzz”/i)).toBeInTheDocument()
  })
})

describe('Project timer', () => {
  it('starts and stops the timer for a project', async () => {
    let running: unknown = null
    const { calls } = setup('/projects/4', {
      'GET /api/projects/4/': { body: project() },
      'GET /api/tasks/': { body: [task()] },
      'GET /api/time/running/': () => ({ body: running }),
      'POST /api/time/start/': () => {
        running = { id: 1, project: 4, project_name: 'MyDeck', started_at: new Date().toISOString(), ended_at: null, note: '', seconds: 0 }
        return { status: 201, body: running }
      },
      'POST /api/time/stop/': () => {
        running = null
        return { status: 204, body: null }
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: /start the timer for mydeck/i }))
    expect(await screen.findByRole('timer')).toHaveTextContent('0:0')
    expect(JSON.parse(calls.find((c) => c.url === '/api/time/start/')!.init!.body as string)).toEqual({ project: 4 })
    await userEvent.click(screen.getByRole('button', { name: /stop the timer for mydeck/i }))
    await waitFor(() => expect(screen.queryByRole('timer')).not.toBeInTheDocument())
  })
})
