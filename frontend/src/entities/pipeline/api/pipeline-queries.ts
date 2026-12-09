import { queryOptions } from '@tanstack/react-query';

import { api } from '@/shared/api';

export const pipelineQueries = {
  status: () =>
    queryOptions({
      queryKey: ['pipeline', 'status'],
      queryFn: () => api.getPipelineStatus(),
      refetchInterval: 60_000,
    }),
};
