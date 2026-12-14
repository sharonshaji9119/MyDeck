import { useQuery } from '@tanstack/react-query'
import type { App } from './apps'
import { apiFetch } from './client'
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

export const getHome = () => apiFetch<HomeSummary>('/api/home/')

export function useHome() {
  return useQuery({ queryKey: ['home'], queryFn: getHome })
}
