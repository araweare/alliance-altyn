import { queryOptions } from '@tanstack/react-query';

import { api, type RecommendationsQuery } from '@/shared/api';

export const recommendationQueries = {
  list: (query: RecommendationsQuery = {}) =>
    queryOptions({
      queryKey: ['recommendations', query],
      queryFn: () => api.getRecommendations(query),
    }),
};
