import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch, toQuery } from './client'

export type InboxKind = 'note' | 'link' | 'idea' | 'task'
export type InboxStatus = 'new' | 'sorted' | 'archived'

export type InboxItem = {
  id: number
  kind: InboxKind
  text: string
  url: string
  title: string
  status: InboxStatus
  created_at: string
  updated_at: string
}

export type InboxDraft = Partial<Pick<InboxItem, 'kind' | 'text' | 'url' | 'title' | 'status'>>
export type InboxFilter = { status?: InboxStatus; kind?: InboxKind }

export const KIND_LABELS: Record<InboxKind, string> = { note: 'Note', link: 'Link', idea: 'Idea', task: 'Task' }

export const listInbox = (filter: InboxFilter = {}) => apiFetch<InboxItem[]>(`/api/inbox/${toQuery(filter)}`)
export const createInboxItem = (draft: InboxDraft) => apiFetch<InboxItem>('/api/inbox/', { method: 'POST', json: draft })
export const updateInboxItem = (id: number, patch: InboxDraft) =>
  apiFetch<InboxItem>(`/api/inbox/${id}/`, { method: 'PATCH', json: patch })
export const deleteInboxItem = (id: number) => apiFetch<null>(`/api/inbox/${id}/`, { method: 'DELETE' })

export function useInbox(filter: InboxFilter = {}) {
  return useQuery({ queryKey: ['inbox', filter], queryFn: () => listInbox(filter) })
}

function useInboxMutation<A>(fn: (arg: A) => Promise<unknown>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['inbox'] })
      void client.invalidateQueries({ queryKey: ['home'] })
    },
  })
}

export const useCreateInboxItem = () => useInboxMutation(createInboxItem)
export const useUpdateInboxItem = () =>
  useInboxMutation(({ id, patch }: { id: number; patch: InboxDraft }) => updateInboxItem(id, patch))
export const useDeleteInboxItem = () => useInboxMutation(deleteInboxItem)
