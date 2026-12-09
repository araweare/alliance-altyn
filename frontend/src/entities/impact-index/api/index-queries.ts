import { queryOptions } from '@tanstack/react-query';

import { api, type IndexQuery } from '@/shared/api';

export const indexQueries = {
  snapshot: (query: IndexQuery) =>
    queryOptions({
      queryKey: ['impact-index', query],
      queryFn: () => api.getIndex(query),
    }),
};
