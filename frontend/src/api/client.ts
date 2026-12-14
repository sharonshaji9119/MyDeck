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
