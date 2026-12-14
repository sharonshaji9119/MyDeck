import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch, toQuery } from './client'

export type AppKind = 'website' | 'software'

export type App = {
  id: number
  kind: AppKind
  name: string
  url: string
  download_url: string
  usage: string
  note: string
  folder: number | null
  pinned: boolean
  open_count: number
  last_opened_at: string | null
  created_at: string
}

export type AppDraft = Partial<Omit<App, 'id' | 'open_count' | 'last_opened_at' | 'created_at'>>

export type Folder = { id: number; name: string; position: number; app_count: number }

/** folder: a folder id, "none" for apps in no folder, or undefined for all. */
export type AppFilter = { folder?: number | 'none'; kind?: AppKind; pinned?: boolean }

export const listApps = (filter: AppFilter = {}) => apiFetch<App[]>(`/api/apps/${toQuery(filter)}`)
export const saveApp = ({ id, ...draft }: AppDraft & { id?: number }) =>
  id
    ? apiFetch<App>(`/api/apps/${id}/`, { method: 'PATCH', json: draft })
    : apiFetch<App>('/api/apps/', { method: 'POST', json: draft })
export const deleteApp = (id: number) => apiFetch<null>(`/api/apps/${id}/`, { method: 'DELETE' })
export const openApp = (id: number) => apiFetch<App>(`/api/apps/${id}/open/`, { method: 'POST' })

export const listFolders = () => apiFetch<Folder[]>('/api/folders/')
export const saveFolder = ({ id, name }: { id?: number; name: string }) =>
  id
    ? apiFetch<Folder>(`/api/folders/${id}/`, { method: 'PATCH', json: { name } })
    : apiFetch<Folder>('/api/folders/', { method: 'POST', json: { name } })
export const deleteFolder = (id: number) => apiFetch<null>(`/api/folders/${id}/`, { method: 'DELETE' })

export function useApps(filter: AppFilter = {}) {
  return useQuery({ queryKey: ['apps', filter], queryFn: () => listApps(filter) })
}

export function useFolders() {
  return useQuery({ queryKey: ['folders'], queryFn: listFolders })
}

function useAppsMutation<A, R>(fn: (arg: A) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const key of ['apps', 'folders', 'home']) void client.invalidateQueries({ queryKey: [key] })
    },
  })
}

export const useSaveApp = () => useAppsMutation(saveApp)
export const useDeleteApp = () => useAppsMutation(deleteApp)
export const useOpenApp = () => useAppsMutation(openApp)
export const useSaveFolder = () => useAppsMutation(saveFolder)
export const useDeleteFolder = () => useAppsMutation(deleteFolder)
