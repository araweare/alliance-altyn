import type { NewsEvent } from '@/shared/api';

import { RISK_CATEGORIES } from '../model/risk-categories';

/** Самая сильная категория риска события (или null, если событие не о компании). */
export function topRisk(event: NewsEvent) {
  let best: (typeof RISK_CATEGORIES)[number] | null = null;
  for (const category of RISK_CATEGORIES) {
    if (!event.risks[category.id]) continue;
    if (!best || event.risks[category.id] > event.risks[best.id]) best = category;
  }
  return best ? { ...best, level: event.risks[best.id] } : null;
}

export const SCOPE_LABELS = {
  local: 'Талас и рудник',
  national: 'Кыргызстан',
  global: 'Мир',
} as const;

export const METHOD_LABELS = {
  rules: 'Правила',
  classifier: 'Классификатор',
  llm: 'LLM',
} as const;
