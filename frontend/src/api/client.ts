// One small wrapper around fetch for every call to the MyDeck API.
// The API is on the same site (proxied), so we use cookies + a CSRF token.

export class ApiError extends Error {
  status: number
  body: unknown

  constructor(status: number, body: unknown) {
    super(`API error ${status}`)
    this.status = status
    this.body = body
  }
}

type ApiInit = Omit<RequestInit, 'body'> & { json?: unknown; body?: BodyInit | null }

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function getCookie(name: string): string | null {
  const match = document.cookie.split('; ').find((part) => part.startsWith(`${name}=`))
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null
}

/** The health check also hands out the CSRF cookie. */
export async function ensureCsrfToken(): Promise<string | null> {
  let token = getCookie('csrftoken')
  if (!token) {
    await fetch('/api/health/', { credentials: 'include' })
    token = getCookie('csrftoken')
  }
  return token
}

export async function apiFetch<T = unknown>(path: string, init: ApiInit = {}): Promise<T> {
  const { json, headers: given, ...rest } = init
  const method = (rest.method ?? 'GET').toUpperCase()
  const headers = new Headers(given)
  headers.set('Accept', 'application/json')
  let body = rest.body
  if (json !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(json)
  }
  if (!SAFE_METHODS.has(method)) {
    const token = await ensureCsrfToken()
    if (token) headers.set('X-CSRFToken', token)
  }

  const response = await fetch(path, { ...rest, method, headers, body, credentials: 'include' })
  const text = await response.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }
  if (!response.ok) throw new ApiError(response.status, data)
  return data as T
}

/** "?status=new&kind=link" from an object, skipping empty values. */
export function toQuery(params: Record<string, string | number | boolean | null | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

function firstMessage(body: unknown): string | null {
  if (typeof body === 'string') return body
  if (Array.isArray(body)) {
    for (const part of body) {
      const found = firstMessage(part)
      if (found) return found
    }
    return null
  }
  if (body && typeof body === 'object') {
    for (const value of Object.values(body as Record<string, unknown>)) {
      const found = firstMessage(value)
      if (found) return found
    }
  }
  return null
}

/** Turn any failed call into one plain sentence for the screen. */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof TypeError) return "Can't reach MyDeck right now. Check your internet and try again."
  if (error instanceof ApiError) {
    if (error.status === 400) return firstMessage(error.body) ?? fallback
    if (error.status === 401 || error.status === 403) return 'Your login has ended. Please log in again.'
    if (error.status === 404) return 'That item is gone. It may have been deleted.'
  }
  return fallback
}
