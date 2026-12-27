import { QueryClient } from '@tanstack/react-query';

export const newQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        // Only a dropped connection or a server fault is worth a second try
        retry: (count, error) => count < 1 && Boolean(error.outcomeUnknown),
      },
      mutations: { retry: false },
    },
  });
