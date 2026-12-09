import type { PipelineSource, PipelineStatus } from '../contract';
import { HOUR } from './time';

const SOURCES: Omit<PipelineSource, 'lastFetchAt'>[] = [
  { id: 'kaktus', name: 'Kaktus.media', kind: 'news', status: 'ok', itemsToday: 64 },
  { id: '24kg', name: '24.kg', kind: 'news', status: 'ok', itemsToday: 58 },
  { id: 'kabar', name: 'Кабар', kind: 'news', status: 'ok', itemsToday: 41 },
  { id: 'economist', name: 'Economist.kg', kind: 'news', status: 'ok', itemsToday: 23 },
  { id: 'akipress', name: 'AKIpress', kind: 'news', status: 'delayed', itemsToday: 37 },
  { id: 'reuters', name: 'Reuters: сырьё', kind: 'news', status: 'ok', itemsToday: 49 },
  { id: 'mchs', name: 'МЧС КР', kind: 'news', status: 'ok', itemsToday: 9 },
  { id: 'nbkr', name: 'НБКР: курсы и золото', kind: 'indicator', status: 'ok', itemsToday: 4 },
  { id: 'hydromet', name: 'Кыргызгидромет', kind: 'weather', status: 'ok', itemsToday: 12 },
  { id: 'open-meteo', name: 'Open-Meteo: перевалы', kind: 'weather', status: 'ok', itemsToday: 15 },
];

export function buildMockPipeline(now: number): PipelineStatus {
  const sources = SOURCES.map((source, i) => ({
    ...source,
    lastFetchAt: new Date(
      now - (source.status === 'delayed' ? 3 * HOUR : (5 + i * 3) * 60_000),
    ).toISOString(),
  }));
  return {
    at: new Date(now - 5 * 60_000).toISOString(),
    collected: sources.reduce((sum, source) => sum + source.itemsToday, 0),
    relevant: 47,
    assessed: 47,
    recommendations: 8,
    llmAvailable: true,
    sources,
  };
}
