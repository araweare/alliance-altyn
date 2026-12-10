import { API_URL, isBackendExpected } from '@/shared/config';

import { ENDPOINTS, type ApiClient } from './contract';
import { createHttpApi } from './http-api';
import { createSnapshotApi } from './snapshot/api';

export type ApiSource = 'http' | 'snapshot';

const HEALTH_TIMEOUT_MS = 1500;

let source: Promise<ApiSource> | undefined;

/**
 * Бэкенд или снимок: один раз спрашиваем /api/health. Ответил OK — работаем с бэкендом,
 * не ответил или ответил ошибкой — на снимке данных до перезагрузки страницы.
 * На опубликованном сайте без NEXT_PUBLIC_API_URL не спрашиваем вовсе.
 */
export function detectApiSource(): Promise<ApiSource> {
  if (!isBackendExpected()) return Promise.resolve('snapshot');
  source ??= fetch(`${API_URL}${ENDPOINTS.health}`, {
    signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
  })
    .then(async (response) =>
      response.ok && (await response.text()).trim() === 'OK' ? 'http' : 'snapshot',
    )
    .catch((): ApiSource => 'snapshot');
  return source;
}

const httpApi = createHttpApi();
const snapshotApi = createSnapshotApi();

async function pick() {
  return (await detectApiSource()) === 'http' ? httpApi : snapshotApi;
}

/** Единая точка доступа к данным: бэкенд, если он жив, иначе снимок. */
export const api: ApiClient = {
  getIndex: async (query) => (await pick()).getIndex(query),
  getDepartments: async () => (await pick()).getDepartments(),
  getEvents: async (query) => (await pick()).getEvents(query),
  getEvent: async (id) => (await pick()).getEvent(id),
  getIndicators: async () => (await pick()).getIndicators(),
  getRecommendations: async (query) => (await pick()).getRecommendations(query),
  getPipelineStatus: async () => (await pick()).getPipelineStatus(),
  assess: async (request) => (await pick()).assess(request),
  removeAssessed: async (articleId) => (await pick()).removeAssessed(articleId),
};
