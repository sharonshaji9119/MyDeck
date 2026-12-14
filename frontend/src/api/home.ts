import { useQuery } from '@tanstack/react-query'
import type { App } from './apps'
import { apiFetch, toQuery } from './client'
import type { InboxItem } from './inbox'

export type HomeDay = { date: string; captured: number; opens: number }

export type HomeSummary = {
  inbox_new: number
  captured_this_week: number
  apps_saved: number
  app_opens_this_week: number
  week: HomeDay[]
  pinned_apps: App[]
  recent_inbox: InboxItem[]
}

/** The browser's time zone, so the week and "today" match your clock. */
const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export const getHome = () => apiFetch<HomeSummary>(`/api/home/${toQuery({ tz: timeZone() })}`)

export function useHome() {
  return useQuery({ queryKey: ['home'], queryFn: getHome })
}
