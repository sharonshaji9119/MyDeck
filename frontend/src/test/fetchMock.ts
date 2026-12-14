import { vi } from 'vitest'

type Reply = { status?: number; body?: unknown } | ((init: RequestInit | undefined, url: string) => { status?: number; body?: unknown })
export type Routes = Record<string, Reply | Reply[]>

/**
 * Replace global fetch. Keys look like "GET /api/me/". A list of replies is
 * used in order (the last one repeats). Unknown routes answer 404.
 */
export function mockFetch(routes: Routes) {
  const calls: { method: string; url: string; init?: RequestInit }[] = []
  const counters: Record<string, number> = {}
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString()
    const method = (init?.method ?? 'GET').toUpperCase()
    const key = `${method} ${url.split('?')[0]}`
    calls.push({ method, url, init })
    const entry = routes[key]
    let reply: Reply | undefined
    if (Array.isArray(entry)) {
      const i = counters[key] ?? 0
      counters[key] = i + 1
      reply = entry[Math.min(i, entry.length - 1)]
    } else {
      reply = entry
    }
    if (!reply) return new Response(JSON.stringify({ detail: 'not mocked' }), { status: 404 })
    const r = typeof reply === 'function' ? reply(init, url) : reply
    if (r.status === 0) throw new TypeError('Failed to fetch')
    return new Response(r.body === undefined || r.status === 204 ? null : JSON.stringify(r.body), {
      status: r.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  vi.stubGlobal('fetch', fn)
  return { fn, calls }
}

export const anonymousSession = {
  status: 401,
  body: { status: 401, data: { flows: [{ id: 'login' }, { id: 'signup' }] }, meta: { is_authenticated: false } },
}

export const authenticatedSession = {
  status: 200,
  body: { status: 200, data: { user: { id: 1, email: 'a@x.com', display: 'a@x.com' } }, meta: { is_authenticated: true } },
}

export const me = { id: 1, email: 'a@x.com', display_name: '', theme: 'dark', palette: 'coral' }

export function config(providers: string[] = [], open = true) {
  return {
    status: 200,
    body: {
      status: 200,
      data: {
        account: { login_methods: ['email'], is_open_for_signup: open },
        socialaccount: { providers: providers.map((id) => ({ id, name: id === 'github' ? 'GitHub' : 'Google', flows: ['provider_redirect'] })) },
      },
    },
  }
}
