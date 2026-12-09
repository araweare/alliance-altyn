import type { RecommendationKind, RecommendationUrgency } from '@/shared/api';

export const RECOMMENDATION_KINDS: Record<RecommendationKind, { label: string }> = {
  avoid: { label: 'Не делать' },
  prepare: { label: 'Подготовиться' },
  opportunity: { label: 'Возможность' },
  check: { label: 'Проверить' },
};

export const RECOMMENDATION_URGENCY: Record<
  RecommendationUrgency,
  { label: string; order: number }
> = {
  now: { label: 'Сейчас', order: 0 },
  today: { label: 'Сегодня', order: 1 },
  week: { label: 'На неделе', order: 2 },
};

export const GENERATED_BY_LABELS = {
  llm: 'Совет LLM',
  rules: 'Правило системы',
} as const;
