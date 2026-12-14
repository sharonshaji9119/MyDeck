import { QueryClient } from '@tanstack/react-query'

/** One cache for the whole app. Data counts as fresh for 30 seconds. */
export function makeQueryClient(options: { retry?: number | false } = {}) {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: options.retry ?? 1 },
      mutations: { retry: false },
    },
  })
}
