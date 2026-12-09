import type {
  ExternalIndicator,
  ImpactIndexSnapshot,
  IndexContribution,
  IndexQuery,
  IndexLevel,
  IndexPoint,
  NewsEvent,
  Period,
  RiskCategory,
} from '../contract';
import { indicatorContributionAt } from './indicators';
import { groupStories } from './story';
import { DAY, HOUR } from './time';

/**
 * Формула индекса (бэкенд повторяет её, контракт тот же).
 *
 * 1. Сила события = влияние² / 5 × уверенность × вес категорий × затухание. Квадрат нужен, чтобы
 *    одно «−5» весило больше россыпи «−1»: −1 → 0,2; −2 → 0,8; −3 → 1,8; −4 → 3,2; −5 → 5.
 *    С порогами уровней это совпадает со шкалой кейса: −3 «требует внимания», −4 «нужна реакция».
 * 2. Несколько новостей об одном событии считаются один раз, по самой сильной (story.ts).
 * 3. Риски складываются по убыванию силы: первый целиком, второй с весом ½, третий ¼ и так далее.
 *    Новый риск не может улучшить индекс, а сотня мелких новостей не может его обрушить.
 * 4. Возможности складываются так же, но весят вдвое меньше: дорогое золото не компенсирует
 *    закрытую дорогу, если металл нельзя вывезти.
 * 5. Индекс = возможности − риски + показатели, в пределах −5…+5. Сумма вкладов = индекс.
 *
 * Масштаб события (рудник, страна, мир) отдельно не умножаем: он уже учтён в оценке влияния.
 */
const RANK_DISCOUNT = 0.5;
const OPPORTUNITY_WEIGHT = 0.5;

/**
 * Вес категории — насколько она опасна для самой возможности работать; полураспад — сколько
 * обычно живёт такое событие. У события берём среднее по его категориям с учётом их баллов.
 */
const CATEGORY: Record<RiskCategory, { weight: number; halfLife: number }> = {
  // Лицензия и закон о недрах: худшее последствие — потеря права на добычу, действует месяцами
  political: { weight: 1.2, halfLife: 14 * DAY },
  // Конфликт с жителями может остановить рудник и быстро не гаснет
  social: { weight: 1.1, halfLife: 7 * DAY },
  // Дорога и электричество: без них работа встаёт сразу, но чинят за дни
  technological: { weight: 1.1, halfLife: 4 * DAY },
  // Погода и стихия: сильно, но коротко
  natural: { weight: 1, halfLife: 2 * DAY },
  // Бьёт по деньгам, а не по работе; цены к тому же входят в индекс ещё раз как показатели
  economic: { weight: 0.9, halfLife: 5 * DAY },
};

const CATEGORIES = Object.keys(CATEGORY) as RiskCategory[];

function profileOf(event: NewsEvent) {
  const total = CATEGORIES.reduce((sum, c) => sum + event.risks[c], 0);
  if (total === 0) return { weight: 1, halfLife: 3 * DAY };
  const mean = (key: 'weight' | 'halfLife') =>
    CATEGORIES.reduce((sum, c) => sum + event.risks[c] * CATEGORY[c][key], 0) / total;
  return { weight: mean('weight'), halfLife: mean('halfLife') };
}

/** Сила события на момент времени, без знака */
function strengthAt(event: NewsEvent, at: number) {
  const age = at - Date.parse(event.publishedAt);
  if (age < 0 || event.impact === 0) return 0;
  const { weight, halfLife } = profileOf(event);
  return (event.impact ** 2 / 5) * event.assessment.confidence * weight * 0.5 ** (age / halfLife);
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

/** Вклады одной стороны, рисков или возможностей: по убыванию силы, каждый следующий вдвое легче */
function sideContributions(stories: NewsEvent[][], at: number, sign: 1 | -1): IndexContribution[] {
  return stories
    .flatMap((story) => {
      const [strongest] = story
        .filter((event) => Math.sign(event.impact) === sign)
        .map((event) => ({ event, strength: strengthAt(event, at) }))
        .sort((x, y) => y.strength - x.strength);
      return strongest && strongest.strength > 0 ? [strongest] : [];
    })
    .sort((x, y) => y.strength - x.strength)
    .map(({ event, strength }, rank) => ({
      kind: 'event' as const,
      refId: event.id,
      label: event.title,
      delta: sign * strength * RANK_DISCOUNT ** rank * (sign > 0 ? OPPORTUNITY_WEIGHT : 1),
    }));
}

/** Из чего сложился индекс в момент времени. Если сумма вышла за шкалу, вклады сжимаем поровну. */
function contributionsAt(stories: NewsEvent[][], indicators: ExternalIndicator[], at: number) {
  const all: IndexContribution[] = [
    ...sideContributions(stories, at, -1),
    ...sideContributions(stories, at, 1),
    ...indicators.map((indicator) => ({
      kind: 'indicator' as const,
      refId: indicator.id,
      label: indicator.name,
      delta: indicatorContributionAt(indicator.id, indicator.history, at),
    })),
  ];
  const sum = all.reduce((total, c) => total + c.delta, 0);
  const value = clamp(sum);
  const scale = sum === 0 ? 1 : value / sum;
  return { value, contributions: all.map((c) => ({ ...c, delta: c.delta * scale })) };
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
  const stories = groupStories(events);
  const valueAt = (at: number) => contributionsAt(stories, indicators, at).value;

  const history: IndexPoint[] = [];
  for (let at = now - SPAN[period]; at < now; at += STEP[period]) {
    history.push({
      at: new Date(at).toISOString(),
      value: round(valueAt(at)),
    });
  }

  const current = contributionsAt(stories, indicators, now);
  const contributions = current.contributions
    .map((c) => ({ ...c, delta: round(c.delta) }))
    .filter((c) => c.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  const value = round(current.value);
  history.push({ at: new Date(now).toISOString(), value });

  return {
    at: new Date(now).toISOString(),
    value,
    level: levelOf(value),
    change24h: round(value - valueAt(now - DAY)),
    change7d: round(value - valueAt(now - 7 * DAY)),
    history,
    contributions,
  };
}
