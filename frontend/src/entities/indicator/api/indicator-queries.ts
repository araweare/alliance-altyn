import { queryOptions } from '@tanstack/react-query';

import { api } from '@/shared/api';

export const indicatorQueries = {
  list: () =>
    queryOptions({
      queryKey: ['indicators'],
      queryFn: () => api.getIndicators(),
    }),
};
