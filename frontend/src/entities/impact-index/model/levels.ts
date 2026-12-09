import type { IndexLevel } from '@/shared/api';

export interface IndexLevelInfo {
  label: string;
  /** Что делать руководителю */
  hint: string;
  /** Цвет уровня: норма, жёлтый, оранжевый, авария */
  tone: 'norma' | 'yellow' | 'orange' | 'avariya';
}

/** Пороги совпадают с levelOf в моках и с бэкендом: ≥1, (−1;1), (−2,5;−1], ≤−2,5 */
export const INDEX_LEVELS: Record<IndexLevel, IndexLevelInfo> = {
  favorable: {
    label: 'Благоприятно',
    hint: 'Внешняя среда работает на компанию: можно пользоваться возможностями.',
    tone: 'norma',
  },
  calm: {
    label: 'Спокойно',
    hint: 'Существенных угроз нет, работаем в обычном режиме.',
    tone: 'yellow',
  },
  attention: {
    label: 'Требует внимания',
    hint: 'Есть риски для работы рудника и поставок. Проверьте советы на сегодня.',
    tone: 'orange',
  },
  reaction: {
    label: 'Нужна реакция',
    hint: 'Внешние события уже мешают работе. Нужны решения руководства.',
    tone: 'avariya',
  },
};
