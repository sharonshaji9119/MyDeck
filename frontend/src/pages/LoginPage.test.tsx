import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { anonymousSession, authenticatedSession, config, me, mockFetch } from '../test/fetchMock'
import { Route, renderWithProviders } from '../test/renderApp'
import { LoginPage } from './LoginPage'
import { SignupPage } from './SignupPage'
import { ChooseNewPasswordPage, ForgotPasswordPage } from './PasswordResetPage'

const routes = (
  <>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/signup" element={<SignupPage />} />
    <Route path="/overview" element={<p>overview</p>} />
    <Route path="/tasks" element={<p>tasks</p>} />
  </>
)

async function fillAndSubmit(button: RegExp) {
  await userEvent.type(screen.getByLabelText(/email/i), 'a@x.com')
  await userEvent.type(screen.getByLabelText(/^password/i), 'long-pass-123!xyz')
  await userEvent.click(screen.getByRole('button', { name: button }))
}

describe('LoginPage', () => {
  it("shows the server's error", async () => {
    document.cookie = 'csrftoken=t'
    mockFetch({
      'GET /_allauth/browser/v1/auth/session': anonymousSession,
      'GET /_allauth/browser/v1/config': config(),
      'POST /_allauth/browser/v1/auth/login': {
        status: 400,
        body: { status: 400, errors: [{ message: 'The email address and/or password you specified are not correct.' }] },
      },
    })
    renderWithProviders(routes, '/login')
    await fillAndSubmit(/^log in$/i)
    expect(await screen.findByText(/password you specified are not correct/i)).toBeInTheDocument()
  })

  it('logs in and goes to the next page', async () => {
    document.cookie = 'csrftoken=t'
    mockFetch({
      'GET /_allauth/browser/v1/auth/session': [anonymousSession, authenticatedSession],
      'GET /_allauth/browser/v1/config': config(),
      'POST /_allauth/browser/v1/auth/login': authenticatedSession,
      'GET /api/me/': { body: me },
    })
    renderWithProviders(routes, '/login?next=%2Ftasks')
    await fillAndSubmit(/^log in$/i)
    expect(await screen.findByText('tasks')).toBeInTheDocument()
  })

  it('ignores an outside next address', async () => {
    document.cookie = 'csrftoken=t'
    mockFetch({
      'GET /_allauth/browser/v1/auth/session': [anonymousSession, authenticatedSession],
      'GET /_allauth/browser/v1/config': config(),
      'POST /_allauth/browser/v1/auth/login': authenticatedSession,
      'GET /api/me/': { body: me },
    })
    renderWithProviders(routes, '/login?next=https%3A%2F%2Fevil.example')
    await fillAndSubmit(/^log in$/i)
    expect(await screen.findByText('overview')).toBeInTheDocument()
  })

  it('hides providers that are not configured', async () => {
    mockFetch({
      'GET /_allauth/browser/v1/auth/session': anonymousSession,
      'GET /_allauth/browser/v1/config': config(['google']),
    })
    renderWithProviders(routes, '/login')
    expect(await screen.findByRole('button', { name: /continue with google/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /github/i })).not.toBeInTheDocument()
  })

  it('a logged-in visitor skips the login page', async () => {
    mockFetch({
      'GET /_allauth/browser/v1/auth/session': authenticatedSession,
      'GET /_allauth/browser/v1/config': config(),
      'GET /api/me/': { body: me },
    })
    renderWithProviders(routes, '/login')
    expect(await screen.findByText('overview')).toBeInTheDocument()
  })
})

describe('SignupPage', () => {
  it('says so when sign-up is closed', async () => {
    mockFetch({
      'GET /_allauth/browser/v1/auth/session': anonymousSession,
      'GET /_allauth/browser/v1/config': config([], false),
    })
    renderWithProviders(routes, '/signup')
    expect(await screen.findByText(/sign-up is closed/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /create account/i })).not.toBeInTheDocument()
  })

  it('creates an account and opens Overview', async () => {
    document.cookie = 'csrftoken=t'
    mockFetch({
      'GET /_allauth/browser/v1/auth/session': [anonymousSession, authenticatedSession],
      'GET /_allauth/browser/v1/config': config(),
      'POST /_allauth/browser/v1/auth/signup': authenticatedSession,
      'GET /api/me/': { body: me },
    })
    renderWithProviders(routes, '/signup')
    await fillAndSubmit(/create account/i)
    expect(await screen.findByText('overview')).toBeInTheDocument()
  })
})

describe('password helpers', () => {
  const all = (
    <>
      {routes}
      <Route path="/account/password/reset" element={<ForgotPasswordPage />} />
      <Route path="/account/password/reset/key/:key" element={<ChooseNewPasswordPage />} />
    </>
  )

  it('the eye shows and hides the password', async () => {
    mockFetch({ 'GET /_allauth/browser/v1/auth/session': anonymousSession, 'GET /_allauth/browser/v1/config': config() })
    renderWithProviders(routes, '/signup')
    const box = await screen.findByLabelText(/^password/i)
    expect(box).toHaveAttribute('type', 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(box).toHaveAttribute('type', 'text')
    await userEvent.click(screen.getByRole('button', { name: 'Hide password' }))
    expect(box).toHaveAttribute('type', 'password')
  })

  it('forgot password sends a reset link', async () => {
    document.cookie = 'csrftoken=t'
    const { calls } = mockFetch({
      'GET /_allauth/browser/v1/auth/session': anonymousSession,
      'GET /_allauth/browser/v1/config': config(),
      'POST /_allauth/browser/v1/auth/password/request': { body: { status: 200 } },
    })
    renderWithProviders(all, '/login')
    await userEvent.click(await screen.findByRole('link', { name: /forgot password/i }))
    await userEvent.type(screen.getByLabelText(/email/i), 'a@x.com')
    await userEvent.click(screen.getByRole('button', { name: /send reset link/i }))
    expect(await screen.findByRole('status')).toHaveTextContent('a@x.com')
    const req = calls.find((c) => c.url.endsWith('/password/request'))!
    expect(JSON.parse(req.init!.body as string)).toEqual({ email: 'a@x.com' })
  })

  it('choosing a new password logs you in', async () => {
    document.cookie = 'csrftoken=t'
    let loggedIn = false
    const { calls } = mockFetch({
      'GET /_allauth/browser/v1/auth/session': () => (loggedIn ? authenticatedSession : anonymousSession),
      'GET /_allauth/browser/v1/config': config(),
      'GET /api/me/': { body: me },
      'GET /_allauth/browser/v1/auth/password/reset': { body: { status: 200 } },
      'POST /_allauth/browser/v1/auth/password/reset': () => {
        loggedIn = true
        return authenticatedSession
      },
    })
    renderWithProviders(
      <>
        {all}
      </>,
      '/account/password/reset/key/abc-123',
    )
    await userEvent.type(await screen.findByLabelText(/^new password/i), 'brand-new-pass-9')
    await userEvent.type(screen.getByLabelText(/^type it again/i), 'brand-new-pass-8')
    await userEvent.click(screen.getByRole('button', { name: /save new password/i }))
    expect(await screen.findByText(/don't match/i)).toBeInTheDocument()
    await userEvent.clear(screen.getByLabelText(/^type it again/i))
    await userEvent.type(screen.getByLabelText(/^type it again/i), 'brand-new-pass-9')
    await userEvent.click(screen.getByRole('button', { name: /save new password/i }))
    expect(await screen.findByText('overview')).toBeInTheDocument()
    const save = calls.find((c) => c.method === 'POST' && c.url.endsWith('/password/reset'))!
    expect(JSON.parse(save.init!.body as string)).toEqual({ key: 'abc-123', password: 'brand-new-pass-9' })
  })

  it('an old link says so', async () => {
    mockFetch({
      'GET /_allauth/browser/v1/auth/session': anonymousSession,
      'GET /_allauth/browser/v1/config': config(),
      'GET /_allauth/browser/v1/auth/password/reset': { status: 400, body: { status: 400 } },
    })
    renderWithProviders(all, '/account/password/reset/key/old')
    expect(await screen.findByRole('alert')).toHaveTextContent(/expired or was already used/i)
  })
})

describe('a password the browser filled in', () => {
  it('stays hidden until it is cleared and typed by hand', async () => {
    mockFetch({ 'GET /_allauth/browser/v1/auth/session': anonymousSession, 'GET /_allauth/browser/v1/config': config() })
    renderWithProviders(routes, '/login')
    const box = await screen.findByLabelText(/^password/i)
    expect(box).toHaveAttribute('autocomplete', 'current-password')
    // Autofill changes the value without any typing.
    fireEvent.change(box, { target: { value: 'saved-by-the-browser' } })
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(box).toHaveAttribute('type', 'password')
    expect(screen.getByRole('status')).toHaveTextContent(/keeps it hidden/i)
    // Adding a letter doesn't unlock the filled-in part.
    await userEvent.type(box, 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(box).toHaveAttribute('type', 'password')
    await userEvent.clear(box)
    await userEvent.type(box, 'typed-by-me')
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(box).toHaveAttribute('type', 'text')
  })
})
