import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { timeZone } from '../lib/format'
import { apiFetch, toQuery } from './client'

export type Range = 7 | 30 | 90
export type KpiKey = 'tasks_completed' | 'focus_minutes' | 'learning_added' | 'apps_opened'

export type Activity = {
  range: Range
  from: string
  to: string
  kpis: Record<KpiKey, { value: number; previous: number }>
  daily: ({ date: string } & Record<KpiKey, number>)[]
  time_by_project: { id: number; name: string; minutes: number }[]
  top_apps: { id: number; name: string; url: string; opens: number }[]
  streak: { current: number; best: number }
}

export type TimeEntry = {
  id: number
  project: number
  project_name: string
  started_at: string
  ended_at: string | null
  note: string
  seconds: number
}

export const activityCsvUrl = (range: Range) => `/api/activity/export/${toQuery({ range, tz: timeZone() })}`

export const getActivity = (range: Range) => apiFetch<Activity>(`/api/activity/${toQuery({ range, tz: timeZone() })}`)
export const useActivity = (range: Range) => useQuery({ queryKey: ['activity', range], queryFn: () => getActivity(range) })

export const getRunning = () => apiFetch<TimeEntry | null>('/api/time/running/')
export const startTimer = (project: number) => apiFetch<TimeEntry>('/api/time/start/', { method: 'POST', json: { project } })
export const stopTimer = () => apiFetch<null>('/api/time/stop/', { method: 'POST' })

export const useRunningTimer = () => useQuery({ queryKey: ['timer'], queryFn: getRunning })
export const listTimeEntries = (project: number) => apiFetch<TimeEntry[]>(`/api/time/?project=${project}`)
export const deleteTimeEntry = (id: number) => apiFetch<null>(`/api/time/${id}/`, { method: 'DELETE' })
export const useTimeEntries = (project: number) =>
  useQuery({ queryKey: ['timer', 'entries', project], queryFn: () => listTimeEntries(project) })

function useTimerMutation<A, R>(fn: (arg: A) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['timer'] })
      void client.invalidateQueries({ queryKey: ['activity'] })
    },
  })
}

export const useStartTimer = () => useTimerMutation(startTimer)
export const useStopTimer = () => useTimerMutation(() => stopTimer())
export const useDeleteTimeEntry = () => useTimerMutation(deleteTimeEntry)

/** "1h 25m", "40m", "0m" */
export function minutesLabel(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`
}

/** "1:05:09" for a running clock. */
export function clock(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const two = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`
}
