import {
  ENDPOINTS,
  type ApiClient,
  type AssessResult,
  type EventsQuery,
  type Period,
} from '../contract';
import { assessByRules } from '../rules/assess';
import { mockResponse } from './delay';
import { buildMockEvents } from './events';
import { buildMockIndex } from './impact-index';
import { buildMockIndicators } from './indicators';
import { buildMockPipeline } from './pipeline';
import { buildMockRecommendations } from './recommendations';
import { DAY } from './time';

const PERIOD_MS: Record<Period, number> = { '7d': 7 * DAY, '30d': 30 * DAY };

function byImpactThenDate(a: { impact: number; publishedAt: string }, b: typeof a) {
  return Math.abs(b.impact) - Math.abs(a.impact) || b.publishedAt.localeCompare(a.publishedAt);
}

/** Мок бэкенда: те же методы и типы, что у HTTP-клиента; даты считаются от текущего момента. */
export function createMockApi(): ApiClient {
  return {
    getIndex(query) {
      const now = Date.now();
      return mockResponse(
        buildMockIndex(buildMockEvents(now), buildMockIndicators(now), query, now),
      );
    },

    getEvents({ period, category, department }: EventsQuery) {
      const now = Date.now();
      const from = now - PERIOD_MS[period];
      const events = buildMockEvents(now)
        .filter((event) => Date.parse(event.publishedAt) >= from)
        .filter((event) => !category || event.risks[category] > 0)
        .filter((event) => !department || event.departments.includes(department))
        .sort(byImpactThenDate);
      // У демо-событий влияние сильнее, и реальные новости из базы (db-…) уходили бы в конец:
      // чередуем, каждая вторая — реальная, внутри каждой группы порядок по силе сохраняется.
      const real = events.filter((event) => event.id.startsWith('db-'));
      const demo = events.filter((event) => !event.id.startsWith('db-'));
      const mixed = Array.from({ length: Math.max(real.length, demo.length) }, (_, i) =>
        [demo[i], real[i]].filter((event) => event !== undefined),
      ).flat();
      return mockResponse(mixed);
    },

    async getEvent(id) {
      const event = buildMockEvents(Date.now()).find((e) => e.id === id);
      if (!event) throw new Error(`Событие ${id} не найдено`);
      return mockResponse(event);
    },

    getIndicators() {
      return mockResponse(buildMockIndicators(Date.now()));
    },

    getRecommendations({ department } = {}) {
      const now = Date.now();
      const active = buildMockRecommendations(now)
        .filter((r) => !r.validUntil || Date.parse(r.validUntil) > now)
        .filter((r) => !department || r.departments.includes(department));
      return mockResponse(active);
    },

    getPipelineStatus() {
      return mockResponse(buildMockPipeline(Date.now()));
    },

    // Оценка новости живая даже в демо: серверный маршрут сайта зовёт LLM.
    // Если маршрут недоступен (например, сайт открыт как статика), оцениваем правилами в браузере.
    async assess(request) {
      try {
        const response = await fetch(ENDPOINTS.assess, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(request),
        });
        if (response.ok) return (await response.json()) as AssessResult;
      } catch {
        // упали на сети — ниже правила
      }
      return mockResponse({ ...assessByRules(request, Date.now()), fallback: 'unavailable' }, 600);
    },
  };
}
