// Login API (django-allauth "headless", browser client = cookie session).
import { ApiError, apiFetch, ensureCsrfToken } from './client'

const BASE = '/_allauth/browser/v1'

export type ProviderId = 'google' | 'github'
export type Provider = { id: ProviderId; name: string }
export type AuthConfig = { providers: Provider[]; signupOpen: boolean }

type ConfigResponse = {
  data: {
    account?: { is_open_for_signup?: boolean }
    socialaccount?: { providers?: { id: string; name: string }[] }
  }
}

export async function getConfig(): Promise<AuthConfig> {
  const res = await apiFetch<ConfigResponse>(`${BASE}/config`)
  const providers = (res.data.socialaccount?.providers ?? []).filter(
    (p): p is Provider => p.id === 'google' || p.id === 'github',
  )
  return { providers, signupOpen: res.data.account?.is_open_for_signup ?? true }
}

/** True when logged in. A 401 just means "not logged in". */
export async function getSession(): Promise<boolean> {
  try {
    await apiFetch(`${BASE}/auth/session`)
    return true
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 410)) return false
    throw err
  }
}

export function login(email: string, password: string) {
  return apiFetch(`${BASE}/auth/login`, { method: 'POST', json: { email, password } })
}

export function signup(email: string, password: string) {
  return apiFetch(`${BASE}/auth/signup`, { method: 'POST', json: { email, password } })
}

/** Email a link for choosing a new password. */
export function requestPasswordReset(email: string) {
  return apiFetch(`${BASE}/auth/password/request`, { method: 'POST', json: { email } })
}

/** Is this reset link still good? */
export async function checkResetKey(key: string): Promise<boolean> {
  try {
    await apiFetch(`${BASE}/auth/password/reset`, { headers: { 'X-Password-Reset-Key': key } })
    return true
  } catch {
    return false
  }
}

/** Save the new password. MyDeck logs you in right after. */
export async function resetPassword(key: string, password: string): Promise<void> {
  try {
    await apiFetch(`${BASE}/auth/password/reset`, { method: 'POST', json: { key, password } })
  } catch (err) {
    // 401 means "saved, but log in now" — still a success.
    if (!(err instanceof ApiError && err.status === 401)) throw err
  }
}

export async function logout(): Promise<void> {
  try {
    await apiFetch(`${BASE}/auth/session`, { method: 'DELETE' })
  } catch (err) {
    // allauth answers 401 once the session is gone: that is success.
    if (!(err instanceof ApiError && err.status === 401)) throw err
  }
}

/** Google/GitHub login: a real form post, so the browser follows the redirects. */
export async function redirectToProvider(provider: ProviderId, next = '/overview') {
  const token = await ensureCsrfToken()
  const form = document.createElement('form')
  form.method = 'POST'
  form.action = `${BASE}/auth/provider/redirect`
  const fields = { provider, callback_url: next, process: 'login', csrfmiddlewaretoken: token ?? '' }
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = name
    input.value = value
    form.appendChild(input)
  }
  document.body.appendChild(form)
  form.submit()
}

/** Turn any failure into one plain sentence for the screen. */
export function firstErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    const body = err.body as { errors?: { message?: string }[] } | null
    const message = body && typeof body === 'object' ? body.errors?.[0]?.message : undefined
    if (message) return message
    if (err.status === 403) return 'Sign-up is closed right now.'
    if (err.status === 401) return 'Please log in again.'
    if (err.status === 429) return 'Too many tries. Wait a minute and try again.'
  }
  if (err instanceof TypeError) return "Can't reach MyDeck. Check your internet and try again."
  return 'Something went wrong. Please try again.'
}
