import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { RequireAuth } from '../auth/RequireAuth'
import { AppShell } from '../layout/AppShell'
import { authenticatedSession, me, mockFetch } from '../test/fetchMock'
import { Route, renderWithProviders } from '../test/renderApp'
import { inboxItem } from '../test/step2Data'

const routes = (
  <Route element={<RequireAuth />}>
    <Route element={<AppShell />}>
      <Route path="/tasks" element={<p>tasks page</p>} />
    </Route>
  </Route>
)

function setup() {
  document.cookie = 'csrftoken=t'
  const mocked = mockFetch({
    'GET /_allauth/browser/v1/auth/session': authenticatedSession,
    'GET /api/me/': { body: me },
    'POST /api/inbox/': (init) => ({
      status: 201,
      body: inboxItem(typeof init!.body === 'string' ? JSON.parse(init!.body) : { kind: 'file' }),
    }),
  })
  renderWithProviders(routes, '/tasks')
  return mocked
}

const posted = (calls: ReturnType<typeof setup>['calls']) =>
  calls
    .filter((c) => c.method === 'POST' && c.url === '/api/inbox/' && typeof c.init!.body === 'string')
    .map((c) => JSON.parse(c.init!.body as string))

describe('Capture panel', () => {
  it('saves a note from any page', async () => {
    const { calls } = setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Capture' }))
    const dialog = screen.getByRole('dialog', { name: /drop it here/i })
    expect(dialog).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/your note/i), 'hi')
    await userEvent.click(screen.getByRole('button', { name: /save to inbox/i }))
    await waitFor(() => expect(posted(calls)).toEqual([{ kind: 'note', text: 'hi', url: '' }]))
    expect(await screen.findByText('Saved to Inbox.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('pasting a URL switches to Link and adds https://', async () => {
    const { calls } = setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Capture' }))
    const note = screen.getByLabelText(/your note/i)
    fireEvent.paste(note, { clipboardData: { getData: () => 'youtube.com/watch?v=1' } })
    expect(screen.getByRole('button', { name: 'Link' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText(/link address/i)).toHaveValue('youtube.com/watch?v=1')
    await userEvent.click(screen.getByRole('button', { name: /save to inbox/i }))
    await waitFor(() =>
      expect(posted(calls)).toEqual([{ kind: 'link', text: '', url: 'https://youtube.com/watch?v=1' }]),
    )
  })

  it('blocks an empty save', async () => {
    const { calls } = setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Capture' }))
    await userEvent.type(screen.getByLabelText(/your note/i), '   ')
    await userEvent.click(screen.getByRole('button', { name: /save to inbox/i }))
    expect(screen.getByRole('alert')).toHaveTextContent('Write something first.')
    expect(posted(calls)).toEqual([])
  })

  it('Escape closes it and Alt+N opens it', async () => {
    setup()
    await screen.findByRole('button', { name: 'Capture' })
    await userEvent.keyboard('{Alt>}n{/Alt}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('drops a file and sends it as a form upload', async () => {
    const { calls } = setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Capture' }))
    const file = new File(['hello'], 'notes.pdf', { type: 'application/pdf' })
    await userEvent.upload(screen.getByLabelText('Choose a file'), file)
    expect(screen.getByText('notes.pdf')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /save to inbox/i }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
    const form = calls.find((c) => c.method === 'POST')!.init!.body as FormData
    expect(form.get('kind')).toBe('file')
    expect((form.get('upload') as File).name).toBe('notes.pdf')
  })

  it('refuses a file over 20 MB before uploading', async () => {
    const { calls } = setup()
    await userEvent.click(await screen.findByRole('button', { name: 'Capture' }))
    const big = new File(['x'], 'huge.zip')
    Object.defineProperty(big, 'size', { value: 21 * 1024 * 1024 })
    await userEvent.upload(screen.getByLabelText('Choose a file'), big)
    expect(screen.getByRole('alert')).toHaveTextContent('too big')
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })
})
