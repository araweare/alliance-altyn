/**
 * Адрес бэкенда (altyn/api). Жив ли он, фронт проверяет сам через /api/health
 * и без него работает на моках. Другой адрес — в .env.local: NEXT_PUBLIC_API_URL=…
 */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';
