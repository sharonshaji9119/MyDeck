import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { apiFetch, toQuery } from './client'

export type SearchKind = 'project' | 'task' | 'learning' | 'app' | 'inbox'

export type SearchHit = {
  id: number
  title: string
  snippet?: string
  meta?: string
  tags?: string[]
  done?: boolean
  in_file?: boolean
  url?: string
  file_url?: string | null
  to: string
}

export type SearchResult = { q: string; total: number; groups: { kind: SearchKind; label: string; items: SearchHit[] }[] }

export const search = (q: string) => apiFetch<SearchResult>(`/api/search/${toQuery({ q })}`)

export const useSearch = (q: string) =>
  useQuery({ queryKey: ['search', q], queryFn: () => search(q), enabled: q.trim().length > 0, placeholderData: keepPreviousData })
