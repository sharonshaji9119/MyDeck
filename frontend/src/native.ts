// Only used inside the Android app (Capacitor). In a normal browser these do nothing.
import { Capacitor } from '@capacitor/core'
import type { Task } from './api/work'

export const isNativeApp = () => Capacitor.isNativePlatform()

let asked = false

/**
 * Hand upcoming reminders to the phone, so they ring even when MyDeck is closed.
 * Each call replaces the earlier set, so edited or finished tasks don't ring.
 */
export async function scheduleNativeReminders(tasks: Task[]) {
  if (!isNativeApp()) return
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  if (!asked) {
    asked = true
    const status = await LocalNotifications.checkPermissions()
    if (status.display === 'prompt' || status.display === 'prompt-with-rationale') await LocalNotifications.requestPermissions()
  }
  const pending = await LocalNotifications.getPending()
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) })
  const now = Date.now()
  const soon = tasks.filter((t) => t.remind_at && new Date(t.remind_at).getTime() > now)
  if (!soon.length) return
  await LocalNotifications.schedule({
    notifications: soon.map((t) => ({
      id: t.id,
      title: `Reminder: ${t.title}`,
      body: t.project_name ? `Project: ${t.project_name}` : 'From your MyDeck tasks',
      schedule: { at: new Date(t.remind_at!), allowWhileIdle: true },
      isExactNotification: false,
      extra: { url: '/tasks' },
    })),
  })
}

/** On log out: a reminder must not ring for someone who is no longer logged in. */
export async function cancelNativeReminders() {
  if (!isNativeApp()) return
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  const pending = await LocalNotifications.getPending()
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) })
}
