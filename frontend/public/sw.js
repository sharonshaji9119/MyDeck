/* MyDeck service worker.
 *
 * - Keeps the app itself (page, scripts, styles, fonts, icons) so it opens with no internet.
 * - Keeps a copy of what you last saw from the API, so offline you can still look (open-only).
 *   Changes need the internet; nothing is queued.
 * - Receives things shared from other apps (phone Share menu) and hands them to the app.
 * - Opens the Tasks page when you tap a reminder.
 */
const VERSION = 'v1'
const SHELL = `mydeck-shell-${VERSION}`
const DATA = 'mydeck-data'
const SHARE = 'mydeck-share'
const SHELL_FILES = ['/', '/index.html', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png']
// Never kept on the device: downloads of everything, and anything about passwords.
const NO_CACHE = ['/api/activity/export/', '/api/health/', '/api/backup/', '/_allauth/browser/v1/auth/password']
const MAX_CACHED_FILE = 8 * 1024 * 1024

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('mydeck-shell-') && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  // Logging out forgets the offline copy of your data.
  if (event.data === 'clear-data') event.waitUntil(Promise.all([caches.delete(DATA), caches.delete(SHARE)]))
})

const offlineJson = () =>
  new Response(JSON.stringify({ detail: 'You are offline.' }), { status: 503, headers: { 'Content-Type': 'application/json' } })

async function networkFirstData(request) {
  try {
    const response = await fetch(request)
    const size = Number(response.headers.get('Content-Length') || 0)
    if (response.ok && size <= MAX_CACHED_FILE) {
      const copy = response.clone()
      caches.open(DATA).then((cache) => cache.put(request, copy))
    }
    return response
  } catch {
    return (await caches.match(request, { cacheName: DATA })) || offlineJson()
  }
}

async function networkFirstPage(request) {
  try {
    const response = await fetch(request)
    if (response.ok) {
      const copy = response.clone()
      caches.open(SHELL).then((cache) => cache.put('/index.html', copy))
    }
    return response
  } catch {
    return (await caches.match('/index.html', { cacheName: SHELL })) || Response.error()
  }
}

async function cacheFirst(request) {
  const hit = await caches.match(request)
  if (hit) return hit
  const response = await fetch(request)
  if (response.ok) {
    const copy = response.clone()
    caches.open(SHELL).then((cache) => cache.put(request, copy))
  }
  return response
}

async function receiveShare(request) {
  const form = await request.formData()
  const cache = await caches.open(SHARE)
  await Promise.all((await cache.keys()).map((k) => cache.delete(k)))
  const meta = { title: form.get('title') || '', text: form.get('text') || '', url: form.get('url') || '', files: [] }
  const files = form.getAll('files').filter((f) => f && typeof f === 'object' && f.size > 0)
  for (const [i, file] of files.slice(0, 1).entries()) {
    const key = `/shared/file-${i}`
    meta.files.push({ key, name: file.name, type: file.type })
    await cache.put(key, new Response(file, { headers: { 'Content-Type': file.type || 'application/octet-stream' } }))
  }
  await cache.put('/shared/meta', new Response(JSON.stringify(meta), { headers: { 'Content-Type': 'application/json' } }))
  return Response.redirect(new URL('/share?from=share-menu', self.location.origin).href, 303)
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (request.method === 'POST' && url.pathname === '/share-target') {
    event.respondWith(receiveShare(request))
    return
  }
  if (request.method !== 'GET') return
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_allauth/')) {
    if (NO_CACHE.some((p) => url.pathname.startsWith(p))) return
    event.respondWith(networkFirstData(request))
    return
  }
  if (url.pathname.startsWith('/admin') || url.pathname.startsWith('/accounts') || url.pathname.startsWith('/static')) return
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request))
    return
  }
  event.respondWith(cacheFirst(request))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = (event.notification.data && event.notification.data.url) || '/tasks'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const open = wins.find((w) => new URL(w.url).origin === self.location.origin)
      if (open) {
        open.focus()
        return open.navigate(target)
      }
      return self.clients.openWindow(target)
    }),
  )
})
