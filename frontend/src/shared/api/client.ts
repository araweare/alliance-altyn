import { API_URL, isBackendExpected } from '@/shared/config';

import { ENDPOINTS, type ApiClient } from './contract';
import { createHttpApi } from './http-api';
import { createMockApi } from './mock/api';

export type ApiSource = 'http' | 'mock';

const HEALTH_TIMEOUT_MS = 1500;

let source: Promise<ApiSource> | undefined;

/**
 * Бэкенд или моки: один раз спрашиваем /api/health. Ответил OK — работаем с бэкендом,
 * не ответил или ответил ошибкой — на демо-данных до перезагрузки страницы.
 * На опубликованном сайте без NEXT_PUBLIC_API_URL не спрашиваем вовсе.
 */
export function detectApiSource(): Promise<ApiSource> {
  if (!isBackendExpected()) return Promise.resolve('mock');
  source ??= fetch(`${API_URL}${ENDPOINTS.health}`, {
    signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
  })
    .then(async (response) =>
      response.ok && (await response.text()).trim() === 'OK' ? 'http' : 'mock',
    )
    .catch((): ApiSource => 'mock');
  return source;
}

const httpApi = createHttpApi();
const mockApi = createMockApi();

async function pick() {
  return (await detectApiSource()) === 'http' ? httpApi : mockApi;
}

/** Единая точка доступа к данным: бэкенд, если он жив, иначе моки. */
export const api: ApiClient = {
  getIndex: async (query) => (await pick()).getIndex(query),
  getEvents: async (query) => (await pick()).getEvents(query),
  getEvent: async (id) => (await pick()).getEvent(id),
  getIndicators: async () => (await pick()).getIndicators(),
  getRecommendations: async (query) => (await pick()).getRecommendations(query),
  getPipelineStatus: async () => (await pick()).getPipelineStatus(),
  assess: async (request) => (await pick()).assess(request),
};
