import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { anonymousSession, authenticatedSession, config, me, mockFetch } from '../test/fetchMock'
import { Route, renderWithProviders } from '../test/renderApp'
import { LoginPage } from './LoginPage'
import { SignupPage } from './SignupPage'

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
  await userEvent.type(screen.getByLabelText(/password/i), 'long-pass-123!xyz')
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
