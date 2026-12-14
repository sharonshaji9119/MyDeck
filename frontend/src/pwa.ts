// The installable app: service worker, install button, offline state, notifications.
import { useEffect, useState, useSyncExternalStore } from 'react'

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* The app still works, just not offline. */
    })
  })
}

/** Forget the offline copy of your data (on log out). */
export function clearOfflineData() {
  navigator.serviceWorker?.controller?.postMessage('clear-data')
}

function subscribeOnline(callback: () => void) {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true)
}

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

let deferred: InstallPrompt | null = null
let justInstalled = false
const listeners = new Set<() => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferred = event as InstallPrompt
    listeners.forEach((l) => l())
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    justInstalled = true
    listeners.forEach((l) => l())
  })
}

/** The browser's "Install app" offer, when it has one. */
export function useInstallPrompt() {
  const [, force] = useState(0)
  useEffect(() => {
    const l = () => force((n) => n + 1)
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  }, [])
  const installed = justInstalled || (typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches)
  return {
    canInstall: !!deferred,
    installed,
    install: async () => {
      if (!deferred) return
      await deferred.prompt()
      deferred = null
      force((n) => n + 1)
    },
  }
}

export type NotifyState = 'unsupported' | 'default' | 'granted' | 'denied'

export function notifyState(): NotifyState {
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission as NotifyState
}

/** Show a notification through the service worker when there is one (works on phones). */
export async function showNotification(title: string, body: string, url = '/tasks') {
  if (notifyState() !== 'granted') return false
  const reg = await navigator.serviceWorker?.getRegistration?.()
  if (reg) {
    await reg.showNotification(title, { body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url }, tag: url + title })
  } else {
    new Notification(title, { body, icon: '/icons/icon-192.png' })
  }
  return true
}
