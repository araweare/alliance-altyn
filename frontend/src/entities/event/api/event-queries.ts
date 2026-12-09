import { queryOptions } from '@tanstack/react-query';

import { api, type EventsQuery } from '@/shared/api';

export const eventQueries = {
  all: () => ['events'] as const,
  list: (query: EventsQuery) =>
    queryOptions({
      queryKey: [...eventQueries.all(), 'list', query],
      queryFn: () => api.getEvents(query),
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: [...eventQueries.all(), 'detail', id],
      queryFn: () => api.getEvent(id),
    }),
};
