import { describe, expect, it } from 'vitest'
import { greeting, hostOf, initials, looksLikeUrl, normalizeUrl, timeAgo } from './format'

describe('format helpers', () => {
  it('adds https:// only when missing', () => {
    expect(normalizeUrl(' youtube.com/watch?v=1 ')).toBe('https://youtube.com/watch?v=1')
    expect(normalizeUrl('http://localhost:3000')).toBe('http://localhost:3000')
    expect(normalizeUrl('')).toBe('')
  })

  it('spots a pasted web address', () => {
    expect(looksLikeUrl('https://claude.ai/new')).toBe(true)
    expect(looksLikeUrl('github.com/sam')).toBe(true)
    expect(looksLikeUrl('buy milk')).toBe(false)
    expect(looksLikeUrl('see github.com')).toBe(false)
  })

  it('makes badges, hosts, times and greetings', () => {
    expect(initials('Google Drive')).toBe('GD')
    expect(initials('claude')).toBe('CL')
    expect(hostOf('https://www.github.com/x')).toBe('github.com')
    const now = Date.parse('2026-12-14T12:00:00Z')
    expect(timeAgo('2026-12-14T11:59:30Z', now)).toBe('just now')
    expect(timeAgo('2026-12-14T11:30:00Z', now)).toBe('30 min ago')
    expect(timeAgo('2026-12-13T12:00:00Z', now)).toBe('yesterday')
    expect(greeting(9)).toBe('morning')
    expect(greeting(14)).toBe('afternoon')
    expect(greeting(21)).toBe('evening')
  })
})
