import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch, toQuery } from './client'

export type InboxKind = 'note' | 'link' | 'idea' | 'task' | 'file' | 'voice'
export type InboxStatus = 'new' | 'sorted' | 'archived'

export type InboxItem = {
  id: number
  kind: InboxKind
  text: string
  url: string
  title: string
  status: InboxStatus
  file_url: string | null
  file_name: string
  file_size: number
  file_type: string
  created_at: string
  updated_at: string
}

export type InboxDraft = Partial<Pick<InboxItem, 'kind' | 'text' | 'url' | 'title' | 'status'>> & { upload?: File | Blob | null; uploadName?: string }
export type InboxFilter = { status?: InboxStatus; kind?: InboxKind }

export const KIND_LABELS: Record<InboxKind, string> = { note: 'Note', link: 'Link', idea: 'Idea', task: 'Task', file: 'File', voice: 'Voice note' }

export const listInbox = (filter: InboxFilter = {}) => apiFetch<InboxItem[]>(`/api/inbox/${toQuery(filter)}`)
export function createInboxItem({ upload, uploadName, ...draft }: InboxDraft) {
  if (!upload) return apiFetch<InboxItem>('/api/inbox/', { method: 'POST', json: draft })
  const form = new FormData()
  for (const [key, value] of Object.entries(draft)) if (value) form.append(key, String(value))
  form.append('upload', upload, uploadName ?? (upload instanceof File ? upload.name : 'file'))
  return apiFetch<InboxItem>('/api/inbox/', { method: 'POST', body: form })
}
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
