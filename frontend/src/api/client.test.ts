import { describe, expect, it } from 'vitest'
import { mockFetch } from '../test/fetchMock'
import { ApiError, apiFetch } from './client'

describe('apiFetch', () => {
  it('sends CSRF header on POST', async () => {
    document.cookie = 'csrftoken=abc'
    const { calls } = mockFetch({ 'POST /api/thing/': { body: { ok: true } } })
    await apiFetch('/api/thing/', { method: 'POST', json: { a: 1 } })
    const headers = new Headers(calls[0].init!.headers)
    expect(headers.get('X-CSRFToken')).toBe('abc')
    expect(headers.get('Content-Type')).toBe('application/json')
    expect(calls[0].init!.body).toBe('{"a":1}')
    expect(calls[0].init!.credentials).toBe('include')
  })

  it('fetches a CSRF cookie first when missing', async () => {
    const { calls } = mockFetch({
      'GET /api/health/': () => {
        document.cookie = 'csrftoken=fresh'
        return { body: { status: 'ok' } }
      },
      'PATCH /api/me/': { body: {} },
    })
    await apiFetch('/api/me/', { method: 'PATCH', json: {} })
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual(['GET /api/health/', 'PATCH /api/me/'])
    expect(new Headers(calls[1].init!.headers).get('X-CSRFToken')).toBe('fresh')
  })

  it('does not send CSRF on GET', async () => {
    document.cookie = 'csrftoken=abc'
    const { calls } = mockFetch({ 'GET /api/me/': { body: {} } })
    await apiFetch('/api/me/')
    expect(new Headers(calls[0].init!.headers).get('X-CSRFToken')).toBeNull()
  })

  it('throws ApiError with status and body', async () => {
    mockFetch({ 'GET /api/me/': { status: 400, body: { errors: [{ message: 'nope' }] } } })
    const err = (await apiFetch('/api/me/').catch((e: unknown) => e)) as ApiError
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(400)
    expect(err.body).toEqual({ errors: [{ message: 'nope' }] })
  })

  it('returns null for empty responses', async () => {
    mockFetch({ 'GET /api/x/': { status: 204 } })
    expect(await apiFetch('/api/x/')).toBeNull()
  })
})
