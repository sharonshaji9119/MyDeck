// Task reminders: a notification when a task's "Remind me" time comes.
// In the browser this works while MyDeck is open (or installed and running).
// In the Android app, reminders are also handed to the phone so they ring
// even when MyDeck is closed (see native.ts).
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { listTasks } from './api/work'
import type { Task } from './api/work'
import { scheduleNativeReminders } from './native'
import { showNotification } from './pwa'

const KEY = 'mydeck.reminded'

function remembered(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) || '[]') as string[])
  } catch {
    return new Set()
  }
}

function remember(ids: Set<string>) {
  localStorage.setItem(KEY, JSON.stringify([...ids].slice(-200)))
}

export function useReminders(enabled = true) {
  const upcoming = useQuery({
    queryKey: ['tasks', 'reminders'],
    queryFn: () => listTasks({ reminders: 'upcoming' }),
    refetchInterval: 5 * 60_000,
    enabled,
  })
  const [due, setDue] = useState<Task[]>([])

  useEffect(() => {
    if (upcoming.data) void scheduleNativeReminders(upcoming.data)
  }, [upcoming.data])

  useEffect(() => {
    const tasks = upcoming.data
    if (!tasks?.length) return
    function check() {
      const now = Date.now()
      const done = remembered()
      const ring = tasks!.filter((t) => t.remind_at && new Date(t.remind_at).getTime() <= now && !done.has(`${t.id}@${t.remind_at}`))
      if (!ring.length) return
      ring.forEach((t) => done.add(`${t.id}@${t.remind_at}`))
      remember(done)
      void Promise.all(ring.map((t) => showNotification(`Reminder: ${t.title}`, t.project_name ? `Project: ${t.project_name}` : 'From your MyDeck tasks'))).then(
        (shown) => {
          // No notification permission: show it inside the app instead.
          const quiet = ring.filter((_, i) => !shown[i])
          if (quiet.length) setDue((d) => [...d, ...quiet])
        },
      )
    }
    check()
    const id = window.setInterval(check, 30_000)
    return () => window.clearInterval(id)
  }, [upcoming.data])

  return { due, dismiss: (id: number) => setDue((d) => d.filter((t) => t.id !== id)) }
}
