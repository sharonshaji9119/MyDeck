import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { timeZone } from '../lib/format'
import { apiFetch, toQuery } from './client'

export type LearningKind = 'word' | 'concept' | 'note' | 'video' | 'article' | 'screenshot' | 'document' | 'code'

export const LEARNING_KINDS: Record<LearningKind, string> = {
  word: 'Word',
  concept: 'Concept',
  note: 'Note',
  video: 'Video',
  article: 'Article',
  screenshot: 'Screenshot',
  document: 'Document',
  code: 'Code',
}

export type LearningItem = {
  id: number
  kind: LearningKind
  title: string
  body: string
  url: string
  language: string
  topic: number | null
  topic_name: string | null
  tags: string[]
  preview_title: string
  preview_description: string
  preview_image: string
  flashcard: boolean
  box: number
  next_review: string | null
  file_url: string | null
  file_name: string
  file_size: number
  file_type: string
  created_at: string
  updated_at: string
}

export type LearningDraft = Partial<Pick<LearningItem, 'kind' | 'title' | 'body' | 'url' | 'language' | 'topic' | 'tags' | 'flashcard'>> & {
  upload?: File | null
  remove_file?: boolean
}

export type Topic = { id: number; name: string; item_count: number }
export type Tag = { id: number; name: string; item_count: number }
export type LearningFilter = { kind?: LearningKind; topic?: number | 'none'; tag?: string; q?: string }

/** JSON normally; a form upload when there's a file to send. */
function body(draft: LearningDraft): { json?: unknown; body?: FormData } {
  const { upload, ...rest } = draft
  if (!upload) return { json: rest }
  const form = new FormData()
  for (const [key, value] of Object.entries(rest)) {
    if (value === undefined || value === null) continue
    if (Array.isArray(value)) value.forEach((v) => form.append(key, String(v)))
    else form.append(key, String(value))
  }
  form.append('upload', upload)
  return { body: form }
}

export const listLearning = (filter: LearningFilter = {}) => apiFetch<LearningItem[]>(`/api/learning/${toQuery(filter)}`)
export const saveLearning = ({ id, ...draft }: LearningDraft & { id?: number }) =>
  apiFetch<LearningItem>(id ? `/api/learning/${id}/` : '/api/learning/', { method: id ? 'PATCH' : 'POST', ...body(draft) })
export const deleteLearning = (id: number) => apiFetch<null>(`/api/learning/${id}/`, { method: 'DELETE' })
export const dueCards = () => apiFetch<LearningItem[]>(`/api/learning/review/${toQuery({ tz: timeZone() })}`)
export const answerCard = ({ id, knew }: { id: number; knew: boolean }) =>
  apiFetch<LearningItem>(`/api/learning/${id}/review/${toQuery({ tz: timeZone() })}`, { method: 'POST', json: { knew } })

export const listTopics = () => apiFetch<Topic[]>('/api/topics/')
export const saveTopic = ({ id, name }: { id?: number; name: string }) =>
  apiFetch<Topic>(id ? `/api/topics/${id}/` : '/api/topics/', { method: id ? 'PATCH' : 'POST', json: { name } })
export const deleteTopic = (id: number) => apiFetch<null>(`/api/topics/${id}/`, { method: 'DELETE' })
export const listTags = () => apiFetch<Tag[]>('/api/tags/')
export const deleteTag = (id: number) => apiFetch<null>(`/api/tags/${id}/`, { method: 'DELETE' })

export const useLearning = (filter: LearningFilter = {}) =>
  useQuery({ queryKey: ['learning', filter], queryFn: () => listLearning(filter) })
export const useDueCards = () => useQuery({ queryKey: ['learning', 'due'], queryFn: dueCards })
export const useTopics = () => useQuery({ queryKey: ['topics'], queryFn: listTopics })
export const useTags = () => useQuery({ queryKey: ['tags'], queryFn: listTags })

function useLearningMutation<A, R>(fn: (arg: A) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const key of ['learning', 'topics', 'tags', 'home', 'activity']) void client.invalidateQueries({ queryKey: [key] })
    },
  })
}

export const useSaveLearning = () => useLearningMutation(saveLearning)
export const useDeleteLearning = () => useLearningMutation(deleteLearning)
export const useSaveTopic = () => useLearningMutation(saveTopic)
export const useDeleteTopic = () => useLearningMutation(deleteTopic)
export const useDeleteTag = () => useLearningMutation(deleteTag)

/** Answering a card doesn't refresh the list mid-review; the page refreshes when you finish. */
export const useAnswerCard = () => useMutation({ mutationFn: answerCard })

/** "1.2 MB" */
export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export const MAX_UPLOAD_MB = 20
