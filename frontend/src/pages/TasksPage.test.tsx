import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { RequireAuth } from '../auth/RequireAuth'
import { AppShell } from '../layout/AppShell'
import { authenticatedSession, me, mockFetch } from '../test/fetchMock'
import type { Routes } from '../test/fetchMock'
import { Route, renderWithProviders } from '../test/renderApp'
import { project, task } from '../test/step2Data'
import { TasksPage } from './TasksPage'

const routes = (
  <Route element={<RequireAuth />}>
    <Route element={<AppShell />}>
      <Route path="/tasks" element={<TasksPage />} />
    </Route>
  </Route>
)

function setup(extra: Routes = {}) {
  document.cookie = 'csrftoken=t'
  const mocked = mockFetch({
    'GET /_allauth/browser/v1/auth/session': authenticatedSession,
    'GET /api/me/': { body: me },
    'GET /api/projects/': { body: [project()] },
    'GET /api/tasks/': {
      body: [
        task({ id: 1, title: 'Plan step 4', status: 'todo', priority: 'high' }),
        task({ id: 2, title: 'Build board', status: 'doing', project: 4, project_name: 'MyDeck' }),
      ],
    },
    ...extra,
  })
  renderWithProviders(routes, '/tasks')
  return mocked
}

const patches = (calls: { method: string; url: string; init?: RequestInit }[]) =>
  calls.filter((c) => c.method === 'PATCH').map((c) => ({ url: c.url, body: JSON.parse(c.init!.body as string) }))

describe('TasksPage', () => {
  it('shows four columns with cards in the right place', async () => {
    setup()
    const todo = await screen.findByRole('region', { name: 'To do' })
    expect(within(todo).getByText('Plan step 4')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'In progress' })).getByText('Build board')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Done' })).getByText('Nothing here')).toBeInTheDocument()
  })

  it('the arrow moves a card to the next column', async () => {
    const { calls } = setup({ 'PATCH /api/tasks/1/': { body: task({ id: 1, status: 'doing' }) } })
    await userEvent.click(await screen.findByRole('button', { name: /move “plan step 4” to in progress/i }))
    await waitFor(() => expect(patches(calls)).toEqual([{ url: '/api/tasks/1/', body: { status: 'doing' } }]))
  })

  it('dropping a card on a column moves it', async () => {
    const { calls } = setup({ 'PATCH /api/tasks/1/': { body: task({ id: 1, status: 'review' }) } })
    const review = await screen.findByRole('region', { name: 'In review' })
    fireEvent.drop(review, { dataTransfer: { getData: () => '1' } })
    await waitFor(() => expect(patches(calls)).toEqual([{ url: '/api/tasks/1/', body: { status: 'review' } }]))
  })

  it('Today filter asks for today’s tasks in your time zone', async () => {
    const { calls } = setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Today' }))
    await waitFor(() => expect(calls.some((c) => c.url.startsWith('/api/tasks/?due=today&tz='))).toBe(true))
  })

  it('new task form saves and a repeat needs a date', async () => {
    const { calls } = setup({ 'POST /api/tasks/': { status: 201, body: task({ id: 9 }) } })
    await userEvent.click(await screen.findByRole('button', { name: /new task/i }))
    const form = within(screen.getByRole('dialog', { name: /new task/i }))
    await userEvent.type(form.getByLabelText(/what needs doing/i), 'Revise flashcards')
    await userEvent.selectOptions(form.getByLabelText(/repeats/i), 'daily')
    await userEvent.click(form.getByRole('button', { name: /add task/i }))
    expect(form.getByRole('alert')).toHaveTextContent('A repeating task needs a due date.')
    fireEvent.change(form.getByLabelText(/due date/i), { target: { value: '2026-12-20' } })
    await userEvent.selectOptions(form.getByLabelText(/project/i), 'MyDeck')
    await userEvent.click(form.getByRole('button', { name: /add task/i }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
    const body = JSON.parse(calls.find((c) => c.method === 'POST')!.init!.body as string)
    expect(body).toMatchObject({ title: 'Revise flashcards', repeat: 'daily', due_date: '2026-12-20', project: 4, status: 'todo' })
  })

  it('list view ticks a task done', async () => {
    const { calls } = setup({ 'PATCH /api/tasks/1/': { body: task({ id: 1, status: 'done' }) } })
    await userEvent.click(await screen.findByRole('button', { name: 'List' }))
    await userEvent.click(await screen.findByRole('button', { name: /mark “plan step 4” done/i }))
    await waitFor(() => expect(patches(calls)).toEqual([{ url: '/api/tasks/1/', body: { status: 'done' } }]))
  })

  it('calendar shows tasks on their day', async () => {
    const today = new Date()
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    setup({ 'GET /api/tasks/': { body: [task({ id: 3, title: 'Dentist', due_date: iso })] } })
    await userEvent.click(await screen.findByRole('button', { name: 'Calendar' }))
    expect(await screen.findByRole('button', { name: 'Dentist' })).toBeInTheDocument()
  })
})
