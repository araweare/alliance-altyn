import type {
  EventScope,
  ExternalIndicator,
  ImpactIndexSnapshot,
  IndexContribution,
  IndexQuery,
  IndexLevel,
  IndexPoint,
  NewsEvent,
  Period,
} from '../contract';
import { DAY, HOUR } from './time';

/**
 * Временная формула индекса для моков (на бэкенде будет своя, контракт тот же).
 *
 * Вклад события = оценка × вес масштаба × уверенность × затухание, делённые на (фон + сумма весов).
 * Фон держит индекс у нуля, когда событий мало; затухание экспоненциальное, полураспад полтора дня.
 * К сумме вкладов событий добавляются вклады внешних показателей. Сумма всех вкладов = значение индекса.
 */
const HALF_LIFE = 1.5 * DAY;
const BASELINE_WEIGHT = 1;
const SCOPE_WEIGHT: Record<EventScope, number> = { local: 1.5, national: 1, global: 0.8 };

function weightAt(event: NewsEvent, at: number) {
  const age = at - Date.parse(event.publishedAt);
  if (age < 0 || event.impact === 0) return 0;
  return SCOPE_WEIGHT[event.scope] * event.assessment.confidence * 0.5 ** (age / HALF_LIFE);
}

function clamp(value: number) {
  return Math.max(-5, Math.min(5, value));
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}

export function levelOf(value: number): IndexLevel {
  if (value >= 1) return 'favorable';
  if (value > -1) return 'calm';
  if (value > -2.5) return 'attention';
  return 'reaction';
}

function eventContributions(events: NewsEvent[], at: number): IndexContribution[] {
  const weights = events.map((event) => weightAt(event, at));
  const total = BASELINE_WEIGHT + weights.reduce((sum, w) => sum + w, 0);
  return events
    .map((event, i) => ({
      kind: 'event' as const,
      refId: event.id,
      label: event.title,
      delta: ((weights[i] ?? 0) * event.impact) / total,
    }))
    .filter((c) => c.delta !== 0);
}

function indicatorContributions(indicators: ExternalIndicator[]): IndexContribution[] {
  return indicators.map((indicator) => ({
    kind: 'indicator' as const,
    refId: indicator.id,
    label: indicator.name,
    delta: indicator.contribution,
  }));
}

function valueAt(events: NewsEvent[], indicatorsPart: number, at: number) {
  const eventsPart = eventContributions(events, at).reduce((sum, c) => sum + c.delta, 0);
  return clamp(eventsPart + indicatorsPart);
}

const STEP: Record<Period, number> = { '7d': 3 * HOUR, '30d': 12 * HOUR };
const SPAN: Record<Period, number> = { '7d': 7 * DAY, '30d': 30 * DAY };

export function buildMockIndex(
  allEvents: NewsEvent[],
  allIndicators: ExternalIndicator[],
  { period, department }: IndexQuery,
  now: number,
): ImpactIndexSnapshot {
  const events = department
    ? allEvents.filter((e) => e.departments.includes(department))
    : allEvents;
  const indicators = department
    ? allIndicators.filter((i) => i.departments.includes(department))
    : allIndicators;
  const indicatorsPart = indicators.reduce((sum, i) => sum + i.contribution, 0);

  const history: IndexPoint[] = [];
  for (let at = now - SPAN[period]; at < now; at += STEP[period]) {
    history.push({
      at: new Date(at).toISOString(),
      value: round(valueAt(events, indicatorsPart, at)),
    });
  }

  const contributions = [...eventContributions(events, now), ...indicatorContributions(indicators)]
    .map((c) => ({ ...c, delta: round(c.delta) }))
    .filter((c) => c.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  const value = round(valueAt(events, indicatorsPart, now));
  history.push({ at: new Date(now).toISOString(), value });

  return {
    at: new Date(now).toISOString(),
    value,
    level: levelOf(value),
    change24h: round(value - valueAt(events, indicatorsPart, now - DAY)),
    change7d: round(value - valueAt(events, indicatorsPart, now - 7 * DAY)),
    history,
    contributions,
  };
}
