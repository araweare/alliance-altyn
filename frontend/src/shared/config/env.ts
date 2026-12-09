/**
 * Источник данных фронта.
 * По умолчанию работаем на моках; когда бэкенд готов, задать в .env.local:
 *   NEXT_PUBLIC_API_MODE=http
 *   NEXT_PUBLIC_API_URL=http://localhost:8000
 */
export const API_MODE: 'mock' | 'http' =
  process.env.NEXT_PUBLIC_API_MODE === 'http' ? 'http' : 'mock';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';
