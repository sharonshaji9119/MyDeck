import { QueryClient } from '@tanstack/react-query'

/**
 * One cache for the whole app. Data counts as fresh for 30 seconds.
 * "offlineFirst": with no internet, still ask, so the service worker can answer
 * from its saved copy (open-only offline). Changes are tried and fail plainly.
 */
export function makeQueryClient(options: { retry?: number | false } = {}) {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: options.retry ?? 1, networkMode: 'offlineFirst' },
      mutations: { retry: false, networkMode: 'always' },
    },
  })
}
