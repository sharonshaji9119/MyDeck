// Netlify build step: make the site and the API one address.
// Requests to /api, /_allauth, /accounts, /admin and /static are passed
// through to the Django host; everything else loads the React app.
//
//   MYDECK_API_ORIGIN=https://your-api-host.example node scripts/write-redirects.mjs
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PROXIED = ['/api', '/_allauth', '/accounts', '/admin', '/static']

export function buildRedirects(origin) {
  const clean = (origin ?? '').trim().replace(/\/+$/, '')
  if (!clean) throw new Error('MYDECK_API_ORIGIN is not set (the https address of the Django API).')
  if (!clean.startsWith('https://')) throw new Error(`MYDECK_API_ORIGIN must start with https:// (got "${clean}").`)
  const lines = PROXIED.map((path) => `${path}/*  ${clean}${path}/:splat  200`)
  // Shared from the phone before the offline helper is running: open the share page.
  lines.push('/share-target  /share  303')
  lines.push('/*  /index.html  200')
  return lines.join('\n') + '\n'
}

export function writeRedirects(distDir, origin) {
  writeFileSync(join(distDir, '_redirects'), buildRedirects(origin))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = fileURLToPath(new URL('../dist', import.meta.url))
  writeRedirects(dist, process.env.MYDECK_API_ORIGIN)
  console.log('Wrote dist/_redirects for', process.env.MYDECK_API_ORIGIN)
}
