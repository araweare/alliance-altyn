import { ENDPOINTS, type ApiClient } from './contract';
import { http } from './http';

function query(params: Record<string, string | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const text = search.toString();
  return text ? `?${text}` : '';
}

/** Клиент реального бэкенда, эндпоинты из контракта. */
export function createHttpApi(): ApiClient {
  return {
    getIndex: ({ period, department }) =>
      http(`${ENDPOINTS.index}${query({ period, department })}`),
    getDepartments: () => http(ENDPOINTS.departments),
    getEvents: ({ period, category, department }) =>
      http(`${ENDPOINTS.events}${query({ period, category, department })}`),
    getEvent: (id) => http(ENDPOINTS.event(id)),
    getIndicators: () => http(ENDPOINTS.indicators),
    getRecommendations: ({ department } = {}) =>
      http(`${ENDPOINTS.recommendations}${query({ department })}`),
    getPipelineStatus: () => http(ENDPOINTS.pipeline),
    assess: (request) => http(ENDPOINTS.assess, { method: 'POST', body: JSON.stringify(request) }),
    removeAssessed: async (articleId) => {
      await http(ENDPOINTS.assessed(articleId), { method: 'DELETE' });
    },
  };
}
