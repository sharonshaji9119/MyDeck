import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JS build script
import { buildRedirects, writeRedirects } from './write-redirects.mjs'

describe('write-redirects', () => {
  it('proxies the API paths and falls back to the app', () => {
    const text: string = buildRedirects('https://api.test/')
    const lines = text.trim().split('\n')
    expect(lines).toContain('/api/*  https://api.test/api/:splat  200')
    expect(lines).toContain('/_allauth/*  https://api.test/_allauth/:splat  200')
    expect(lines).toContain('/accounts/*  https://api.test/accounts/:splat  200')
    expect(lines.at(-1)).toBe('/*  /index.html  200')
  })

  it('writes the file into the build folder', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mydeck-'))
    writeRedirects(dir, 'https://api.test')
    expect(readFileSync(join(dir, '_redirects'), 'utf8')).toContain('https://api.test/api/:splat')
  })

  it('refuses a missing or non-https origin', () => {
    expect(() => buildRedirects('')).toThrow(/MYDECK_API_ORIGIN/)
    expect(() => buildRedirects('http://api.test')).toThrow(/https/)
  })
})
