import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { RequireAuth } from '../auth/RequireAuth'
import { AppShell } from '../layout/AppShell'
import { authenticatedSession, me, mockFetch } from '../test/fetchMock'
import type { Routes } from '../test/fetchMock'
import { Route, renderWithProviders } from '../test/renderApp'
import { project, task } from '../test/step2Data'
import { ProjectDetailPage } from './ProjectDetailPage'
import { ProjectsPage } from './ProjectsPage'

const routes = (
  <Route element={<RequireAuth />}>
    <Route element={<AppShell />}>
      <Route path="/projects" element={<ProjectsPage />} />
      <Route path="/projects/:id" element={<ProjectDetailPage />} />
    </Route>
  </Route>
)

function setup(path: string, extra: Routes = {}) {
  document.cookie = 'csrftoken=t'
  const mocked = mockFetch({
    'GET /_allauth/browser/v1/auth/session': authenticatedSession,
    'GET /api/me/': { body: me },
    'GET /api/projects/': { body: [project()] },
    'GET /api/projects/4/': { body: project({ milestones: [{ id: 1, project: 4, title: 'Login works', done: true, due_date: null, position: 0 }], links: [{ label: 'Repo', url: 'https://github.com/me/mydeck' }] }) },
    'GET /api/tasks/': { body: [task({ title: 'Add tests', project: 4 })] },
    ...extra,
  })
  renderWithProviders(routes, path)
  return mocked
}

describe('Projects', () => {
  it('lists projects with status and progress', async () => {
    setup('/projects')
    const list = await screen.findByRole('list', { name: 'Projects' })
    expect(within(list).getByRole('link', { name: 'MyDeck' })).toHaveAttribute('href', '/projects/4')
    expect(within(list).getByText('In progress')).toBeInTheDocument()
    expect(within(list).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40')
  })

  it('adds a project with a link that gets https://', async () => {
    const { calls } = setup('/projects', { 'POST /api/projects/': { status: 201, body: project({ id: 5, name: 'Portfolio' }) } })
    await userEvent.click(await screen.findByRole('button', { name: /new project/i }))
    const form = within(screen.getByRole('dialog', { name: /new project/i }))
    await userEvent.type(form.getByLabelText(/^name/i), 'Portfolio')
    await userEvent.type(form.getByLabelText(/link 1 name/i), 'Live')
    await userEvent.type(form.getByLabelText(/link 1 address/i), 'example.dev')
    await userEvent.click(form.getByRole('button', { name: /add project/i }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
    const body = JSON.parse(calls.find((c) => c.method === 'POST')!.init!.body as string)
    expect(body).toMatchObject({ name: 'Portfolio', status: 'active', links: [{ label: 'Live', url: 'https://example.dev' }] })
  })

  it('detail page shows milestones, links and the project’s tasks', async () => {
    const { calls } = setup('/projects/4', { 'POST /api/milestones/': { status: 201, body: { id: 2, project: 4, title: 'Deploy', done: false, due_date: null, position: 1 } } })
    expect(await screen.findByRole('heading', { name: /mydeck/i, level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /repo/i })).toHaveAttribute('href', 'https://github.com/me/mydeck')
    expect(screen.getByText('1 / 1 DONE')).toBeInTheDocument()
    expect(await screen.findByText('Add tests')).toBeInTheDocument()
    expect(calls.some((c) => c.url === '/api/tasks/?project=4')).toBe(true)
    await userEvent.type(screen.getByLabelText(/new milestone/i), 'Deploy{enter}')
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url === '/api/milestones/')).toBe(true))
  })

  it('a missing project says so plainly', async () => {
    setup('/projects/99', { 'GET /api/projects/99/': { status: 404, body: { detail: 'Not found.' } } })
    expect(await screen.findByText(/this project is gone/i)).toBeInTheDocument()
  })
})

describe('deleting always asks first', () => {
  const extra: Routes = {
    'DELETE /api/milestones/1/': { status: 204 },
    'DELETE /api/tasks/1/': { status: 204 },
    'GET /api/time/': { body: [{ id: 9, project: 4, project_name: 'MyDeck', started_at: '2026-12-14T08:00:00Z', ended_at: '2026-12-14T08:30:00Z', note: '', seconds: 1800 }] },
    'DELETE /api/time/9/': { status: 204 },
    'DELETE /api/projects/4/': { status: 204 },
  }
  const deletes = (calls: { method: string; url: string }[]) => calls.filter((c) => c.method === 'DELETE').map((c) => c.url)

  async function askThen(name: RegExp) {
    await userEvent.click(await screen.findByRole('button', { name }))
    return screen.getByRole('button', { name: 'Yes, delete' })
  }

  it('a milestone, and Cancel keeps it', async () => {
    const { calls } = setup('/projects/4', extra)
    await askThen(/delete “login works”/i)
    expect(screen.getByText(/delete the milestone “login works”\?/i)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(deletes(calls)).toEqual([])
    await userEvent.click(await askThen(/delete “login works”/i))
    await waitFor(() => expect(deletes(calls)).toEqual(['/api/milestones/1/']))
  })

  it('tracked time and the project itself', async () => {
    const { calls } = setup('/projects/4', extra)
    expect(await screen.findByText('30m')).toBeInTheDocument()
    await userEvent.click(await askThen(/delete “time on/i))
    await waitFor(() => expect(deletes(calls)).toEqual(['/api/time/9/']))
    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }))
    expect(screen.getByText(/its milestones and tracked time go too/i)).toBeInTheDocument()
    expect(deletes(calls)).toHaveLength(1)
  })
})
