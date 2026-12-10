import type { AssessFlow, NewsEvent, RiskCategory } from '../contract';
import type { SnapshotData } from './data';

/** Те же веса, что в pipeline/src/core.ts: снимку нужен расчёт без сервера */
const WEIGHTS: Record<RiskCategory, number> = {
  economic: 0.3,
  political: 0.2,
  social: 0.1,
  technological: 0.25,
  natural: 0.15,
};
const PROXIMITY = { local: 0.9, national: 0.7, global: 0.5 } as const;

const DAY = 86_400_000;
/** Среднее по видам событий: какого вида новость, правила не говорят */
const HALF_LIFE_DAYS = 7;

function contributionOf(event: NewsEvent) {
  const entries = Object.entries(event.risks) as [RiskCategory, number][];
  const total = entries.reduce((sum, [, level]) => sum + level, 0);
  if (!total) return 0;
  const weight = entries.reduce((sum, [risk, level]) => sum + WEIGHTS[risk] * level, 0) / total;
  const severity = (Math.sign(event.impact) * event.impact ** 2) / 5;
  return severity * weight * PROXIMITY[event.scope] * event.assessment.confidence;
}

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Что было бы с индексом, если бы новость вошла в него новым событием. Сервера нет, поэтому
 * новость не сохраняется и не склеивается с похожими.
 */
export function estimateFlow(event: NewsEvent, data: SnapshotData, now: number): AssessFlow {
  const age = Math.max(0, now - Date.parse(event.publishedAt)) / DAY;
  const contribution = contributionOf(event) * 0.5 ** (age / HALF_LIFE_DAYS);
  // I = 5·tanh(S/K), значит S/K = atanh(I/5)
  const shift = (before: number) => ({
    before,
    after: round(5 * Math.tanh(Math.atanh(before / 5) + contribution / data.K)),
  });
  const departments = data.departments
    .filter((d) => event.departments.includes(d.department))
    .map((d) => ({ department: d.department, ...shift(d.value) }))
    .filter((d) => d.before !== d.after)
    .sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before));
  return { ageDays: Math.floor(age), index: shift(data.index.company.value), departments };
}
