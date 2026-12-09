import type { DepartmentId, ExternalIndicator, IndexPoint } from '../contract';
import { DAY, HOUR } from './time';

interface IndicatorSeed {
  id: string;
  name: string;
  unit: string;
  value: number;
  previousValue: number;
  /** Амплитуда колебаний истории относительно текущего значения */
  swing: number;
  /** Знаков после запятой */
  digits: number;
  departments: DepartmentId[];
}

const SEEDS: IndicatorSeed[] = [
  {
    id: 'gold-usd',
    name: 'Золото, мировой рынок',
    unit: '$/унц.',
    value: 4412,
    previousValue: 4361,
    swing: 0.05,
    digits: 0,
    departments: ['finance', 'management'],
  },
  {
    id: 'gold-nbkr',
    name: 'Золото, цена НБКР',
    unit: 'сом/г',
    value: 12470,
    previousValue: 12290,
    swing: 0.05,
    digits: 0,
    departments: ['finance', 'management'],
  },
  {
    id: 'usd-kgs',
    name: 'Доллар',
    unit: 'сом',
    value: 87.9,
    previousValue: 87.4,
    swing: 0.01,
    digits: 2,
    departments: ['finance', 'procurement'],
  },
  {
    id: 'diesel',
    name: 'Дизельное топливо',
    unit: 'сом/л',
    value: 92.5,
    previousValue: 89,
    swing: 0.04,
    digits: 1,
    departments: ['procurement', 'mine', 'energy'],
  },
  {
    id: 'toktogul',
    name: 'Токтогульское водохранилище',
    unit: 'млрд м³',
    value: 13.1,
    previousValue: 13.4,
    swing: 0.03,
    digits: 1,
    departments: ['energy', 'plant'],
  },
  {
    id: 'pass-otmok',
    name: 'Перевал Өтмөк',
    unit: '°C',
    value: -14,
    previousValue: -9,
    swing: 0.4,
    digits: 0,
    departments: ['procurement', 'camp', 'safety'],
  },
];

/**
 * Сколько пунктов индекса показатель даёт самое большее; знак — куда толкает индекс его рост.
 * Вместе не больше полутора пунктов: показатели поправляют картину, но не заменяют события.
 */
const INDICATOR_WEIGHTS: Record<string, number> = {
  // Золото — вся выручка компании, поэтому вдвое тяжелее любого расхода
  'gold-usd': 0.6,
  // Та же цена золота, пересчитанная в сомы: показываем, но второй раз не считаем
  'gold-nbkr': 0,
  // Топливо для техники и генераторов
  diesel: -0.3,
  // Мало воды — риск отключений; мороз на перевале — риск закрытия дороги
  toktogul: 0.25,
  'pass-otmok': 0.25,
  // Выручка в сомах растёт, но дорожает импорт: влияние почти гасится
  'usd-kgs': 0.1,
};

/**
 * Вклад показателя: насколько значение отклонилось от своей средней за 30 дней. Отклонение меряем
 * в стандартных отклонениях самого показателя, два и больше дают полный вес.
 */
export function indicatorContributionAt(id: string, history: IndexPoint[], at: number) {
  const weight = INDICATOR_WEIGHTS[id] ?? 0;
  const point = history.findLast((p) => Date.parse(p.at) <= at) ?? history[0];
  if (!weight || !point) return 0;
  const mean = history.reduce((sum, p) => sum + p.value, 0) / history.length;
  const spread = Math.sqrt(
    history.reduce((sum, p) => sum + (p.value - mean) ** 2, 0) / history.length,
  );
  if (spread === 0) return 0;
  return weight * Math.max(-1, Math.min(1, (point.value - mean) / spread / 2));
}

/** Детерминированный «шум», чтобы история не прыгала между перезагрузками. */
function wave(seed: number, t: number) {
  return Math.sin(t * 0.7 + seed) * 0.6 + Math.sin(t * 0.23 + seed * 2) * 0.4;
}

function round(value: number, digits: number) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function buildMockIndicators(now: number): ExternalIndicator[] {
  return SEEDS.map((seed, index) => {
    const history: IndexPoint[] = Array.from({ length: 30 }, (_, day) => {
      const t = 29 - day;
      const drift = (seed.previousValue - seed.value) * (t / 29) * 3;
      const noise = wave(index + 1, t) * Math.abs(seed.value) * seed.swing * 0.3;
      return {
        at: new Date(now - t * DAY).toISOString(),
        value: round(t === 0 ? seed.value : seed.value + drift + noise, seed.digits),
      };
    });
    return {
      id: seed.id,
      name: seed.name,
      unit: seed.unit,
      value: seed.value,
      previousValue: seed.previousValue,
      updatedAt: new Date(now - (index + 1) * 0.5 * HOUR).toISOString(),
      contribution: Math.round(indicatorContributionAt(seed.id, history, now) * 100) / 100,
      departments: seed.departments,
      history,
    };
  });
}
