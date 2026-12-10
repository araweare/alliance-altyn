const CONFIGURED_API_URL = process.env.NEXT_PUBLIC_API_URL;

/**
 * Адрес бэкенда (pipeline/src/server.ts). Жив ли он, фронт проверяет сам через /api/health
 * и без него работает на снимке данных. Другой адрес — в .env.local: NEXT_PUBLIC_API_URL=…
 */
export const API_URL = CONFIGURED_API_URL || 'http://localhost:8000';

/**
 * Есть ли смысл искать бэкенд. Адрес по умолчанию годится, только когда сам сайт открыт
 * на этом же компьютере: на опубликованном сайте localhost — это компьютер посетителя,
 * и браузер может спросить у него доступ к локальной сети.
 */
export function isBackendExpected() {
  if (CONFIGURED_API_URL) return true;
  return (
    typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)
  );
}
