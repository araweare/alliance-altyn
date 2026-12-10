import type { RecommendationKind, RecommendationUrgency } from '@/shared/api';

export const RECOMMENDATION_KINDS: Record<
  RecommendationKind,
  { label: string; /** Цвет точки рядом с подписью */ dot: string }
> = {
  avoid: { label: 'Не делать', dot: 'bg-avariya' },
  prepare: { label: 'Подготовиться', dot: 'bg-yellow' },
  opportunity: { label: 'Возможность', dot: 'bg-norma' },
  check: { label: 'Проверить', dot: 'bg-gray-400' },
};

export const RECOMMENDATION_URGENCY: Record<
  RecommendationUrgency,
  { label: string; order: number }
> = {
  now: { label: 'Сейчас', order: 0 },
  today: { label: 'Сегодня', order: 1 },
  week: { label: 'На неделе', order: 2 },
};
