import {QueryClient} from '@tanstack/react-query';

function isClientError(error: unknown): boolean {
  const status = (error as {response?: {status?: number}} | undefined)?.response
    ?.status;
  return typeof status === 'number' && status >= 400 && status < 500;
}

/** Shared TanStack Query client for server-state caching in feature modules. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: (failureCount, error) => {
        if (isClientError(error)) {
          return false;
        }
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
});
