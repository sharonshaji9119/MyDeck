import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { anonymousSession, authenticatedSession, me, mockFetch } from '../test/fetchMock'
import { Route, renderWithProviders } from '../test/renderApp'
import { RequireAuth } from './RequireAuth'

const routes = (
  <>
    <Route path="/login" element={<p>login page</p>} />
    <Route element={<RequireAuth />}>
      <Route path="/overview" element={<p>secret overview</p>} />
    </Route>
  </>
)

describe('RequireAuth', () => {
  it('redirects anonymous users to login with next', async () => {
    mockFetch({ 'GET /_allauth/browser/v1/auth/session': anonymousSession })
    renderWithProviders(routes, '/overview')
    expect(await screen.findByText('login page')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/login?next=%2Foverview')
  })

  it('shows the page and applies the saved look when logged in', async () => {
    mockFetch({
      'GET /_allauth/browser/v1/auth/session': authenticatedSession,
      'GET /api/me/': { body: { ...me, theme: 'light', palette: 'cherry' } },
    })
    renderWithProviders(routes, '/overview')
    expect(await screen.findByText('secret overview')).toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.dataset.palette).toBe('cherry')
  })
})
