import { queryOptions } from '@tanstack/react-query';

import { api, type IndexQuery } from '@/shared/api';

export const indexQueries = {
  all: () => ['impact-index'] as const,
  snapshot: (query: IndexQuery) =>
    queryOptions({
      queryKey: [...indexQueries.all(), 'snapshot', query],
      queryFn: () => api.getIndex(query),
    }),
  departments: () =>
    queryOptions({
      queryKey: [...indexQueries.all(), 'departments'],
      queryFn: () => api.getDepartments(),
    }),
};
