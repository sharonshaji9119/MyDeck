import { useQuery } from '@tanstack/react-query'
import type { App } from './apps'
import { timeZone } from '../lib/format'
import { apiFetch, toQuery } from './client'
import type { InboxItem } from './inbox'
import type { ProjectStatus, Task } from './work'

export type HomeDay = { date: string; captured: number; opens: number; done: number }

export type HomeProject = {
  id: number
  name: string
  description: string
  status: ProjectStatus
  progress: number
  tech: string
  updated_at: string
  open_tasks: number
}

export type HomeSummary = {
  inbox_new: number
  captured_this_week: number
  apps_saved: number
  app_opens_this_week: number
  tasks_due_today: number
  tasks_done_this_week: number
  active_projects: number
  learning_items: number
  learning_streak: number
  cards_due: number
  projects: HomeProject[]
  today_tasks: Task[]
  week: HomeDay[]
  pinned_apps: App[]
  recent_inbox: InboxItem[]
}


export const getHome = () => apiFetch<HomeSummary>(`/api/home/${toQuery({ tz: timeZone() })}`)

export function useHome() {
  return useQuery({ queryKey: ['home'], queryFn: getHome })
}
