import {
  ENDPOINTS,
  type ApiClient,
  type AssessRequest,
  type AssessResult,
  type Period,
} from '../contract';
import { assessByRules } from '../rules/assess';
import { loadSnapshot, unpackIndex } from './data';
import { estimateFlow } from './estimate-flow';

const DAY = 86_400_000;
const PERIOD_MS: Record<Period, number> = { '7d': 7 * DAY, '30d': 30 * DAY };

/**
 * Оценка новости живая и без сервера: маршрут сайта зовёт LLM, если задан ключ, иначе правила.
 * Если недоступен и он, правила работают прямо в браузере.
 */
async function assess(request: AssessRequest): Promise<AssessResult> {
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
  return { ...assessByRules(request, Date.now()), fallback: 'unavailable' };
}

/** Работа без сервера: снимок данных вместо базы, те же методы и типы, что у HTTP-клиента. */
export function createSnapshotApi(): ApiClient {
  return {
    async getIndex({ period, department }) {
      const data = await loadSnapshot();
      return unpackIndex(
        data.index[department ?? 'company'],
        Date.parse(data.at) - PERIOD_MS[period],
      );
    },

    async getDepartments() {
      return (await loadSnapshot()).departments;
    },

    async getEvents({ period, category, department }) {
      const data = await loadSnapshot();
      const from = Date.parse(data.at) - PERIOD_MS[period];
      return data.events
        .filter((e) => Date.parse(e.articles?.[0]?.publishedAt ?? e.publishedAt) >= from)
        .filter((e) => !category || e.risks[category] > 0)
        .filter((e) => !department || e.departments.includes(department));
    },

    async getEvent(id) {
      const event = (await loadSnapshot()).events.find((e) => e.id === id);
      if (!event) throw new Error(`Событие ${id} не найдено`);
      return event;
    },

    async getIndicators() {
      return (await loadSnapshot()).indicators;
    },

    async getRecommendations({ department } = {}) {
      const { recommendations } = await loadSnapshot();
      return recommendations.filter((r) => !department || r.departments.includes(department));
    },

    async getPipelineStatus() {
      return (await loadSnapshot()).pipeline;
    },

    async assess(request) {
      const [event, data] = await Promise.all([assess(request), loadSnapshot()]);
      return { ...event, flow: estimateFlow(event, data, Date.now()) };
    },

    async removeAssessed() {
      // Без сервера новость никуда не записывается, убирать нечего
    },
  };
}
