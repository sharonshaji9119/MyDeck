import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { timeZone } from '../lib/format'
import { apiFetch, toQuery } from './client'

export type ProjectStatus = 'idea' | 'active' | 'paused' | 'done'
export type TaskStatus = 'todo' | 'doing' | 'review' | 'done'
export type Priority = 'low' | 'medium' | 'high'
export type Repeat = '' | 'daily' | 'weekly' | 'monthly'

export const PROJECT_STATUS: Record<ProjectStatus, string> = {
  idea: 'Idea',
  active: 'In progress',
  paused: 'Paused',
  done: 'Done',
}
export const TASK_STATUS: Record<TaskStatus, string> = { todo: 'To do', doing: 'In progress', review: 'In review', done: 'Done' }
export const TASK_ORDER: TaskStatus[] = ['todo', 'doing', 'review', 'done']
export const PRIORITY: Record<Priority, string> = { low: 'Low', medium: 'Medium', high: 'High' }
export const REPEAT: Record<Repeat, string> = { '': 'Does not repeat', daily: 'Every day', weekly: 'Every week', monthly: 'Every month' }

export type ProjectLink = { label: string; url: string }

export type Milestone = { id: number; project: number; title: string; done: boolean; due_date: string | null; position: number }

export type Project = {
  id: number
  name: string
  description: string
  notes: string
  status: ProjectStatus
  progress: number
  /** True when progress is counted from ticked milestones and tasks. */
  auto_progress?: boolean
  tech: string
  links: ProjectLink[]
  milestones: Milestone[]
  open_tasks: number
  total_tasks: number
  created_at: string
  updated_at: string
}

export type ProjectDraft = Partial<Pick<Project, 'name' | 'description' | 'notes' | 'status' | 'progress' | 'tech' | 'links'>>

export type Task = {
  id: number
  title: string
  notes: string
  status: TaskStatus
  priority: Priority
  project: number | null
  project_name: string | null
  due_date: string | null
  due_time: string | null
  remind_at: string | null
  repeat: Repeat
  completed_at: string | null
  position: number
  created_at: string
  updated_at: string
}

export type TaskDraft = Partial<Omit<Task, 'id' | 'project_name' | 'completed_at' | 'created_at' | 'updated_at'>>

export type TaskFilter = {
  status?: TaskStatus
  open?: boolean
  priority?: Priority
  project?: number | 'none'
  due?: 'today' | 'week' | 'overdue'
  reminders?: 'upcoming'
  from?: string
  to?: string
}

// ---- Calls ----
export const listProjects = (status?: ProjectStatus) => apiFetch<Project[]>(`/api/projects/${toQuery({ status })}`)
export const getProject = (id: number) => apiFetch<Project>(`/api/projects/${id}/`)
export const saveProject = ({ id, ...draft }: ProjectDraft & { id?: number }) =>
  id
    ? apiFetch<Project>(`/api/projects/${id}/`, { method: 'PATCH', json: draft })
    : apiFetch<Project>('/api/projects/', { method: 'POST', json: draft })
export const deleteProject = (id: number) => apiFetch<null>(`/api/projects/${id}/`, { method: 'DELETE' })

export const saveMilestone = ({ id, ...draft }: Partial<Milestone>) =>
  id
    ? apiFetch<Milestone>(`/api/milestones/${id}/`, { method: 'PATCH', json: draft })
    : apiFetch<Milestone>('/api/milestones/', { method: 'POST', json: draft })
export const deleteMilestone = (id: number) => apiFetch<null>(`/api/milestones/${id}/`, { method: 'DELETE' })

export const listTasks = (filter: TaskFilter = {}) =>
  apiFetch<Task[]>(`/api/tasks/${toQuery({ ...filter, tz: filter.due ? timeZone() : undefined })}`)
export const saveTask = ({ id, ...draft }: TaskDraft & { id?: number }) =>
  id
    ? apiFetch<Task>(`/api/tasks/${id}/`, { method: 'PATCH', json: draft })
    : apiFetch<Task>('/api/tasks/', { method: 'POST', json: draft })
export const deleteTask = (id: number) => apiFetch<null>(`/api/tasks/${id}/`, { method: 'DELETE' })

// ---- Hooks ----
export const useProjects = (status?: ProjectStatus) =>
  useQuery({ queryKey: ['projects', status ?? 'all'], queryFn: () => listProjects(status) })
export const useProject = (id: number) => useQuery({ queryKey: ['projects', 'one', id], queryFn: () => getProject(id) })
export const useTasks = (filter: TaskFilter = {}) => useQuery({ queryKey: ['tasks', filter], queryFn: () => listTasks(filter) })

/** Any change to projects or tasks refreshes both lists and Home. */
function useWorkMutation<A, R>(fn: (arg: A) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const key of ['projects', 'tasks', 'home', 'activity']) void client.invalidateQueries({ queryKey: [key] })
    },
  })
}

export const useSaveProject = () => useWorkMutation(saveProject)
export const useDeleteProject = () => useWorkMutation(deleteProject)
export const useSaveMilestone = () => useWorkMutation(saveMilestone)
export const useDeleteMilestone = () => useWorkMutation(deleteMilestone)
export const useSaveTask = () => useWorkMutation(saveTask)
export const useDeleteTask = () => useWorkMutation(deleteTask)
