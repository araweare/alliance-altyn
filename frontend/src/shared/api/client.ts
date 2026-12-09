import { API_MODE } from '@/shared/config';

import type { ApiClient } from './contract';
import { createHttpApi } from './http-api';
import { createMockApi } from './mock/api';

/** Единая точка доступа к данным: моки или бэкенд, по NEXT_PUBLIC_API_MODE. */
export const api: ApiClient = API_MODE === 'http' ? createHttpApi() : createMockApi();

/** Показывать пометку «Демо-данные» */
export const IS_DEMO_DATA = API_MODE === 'mock';
