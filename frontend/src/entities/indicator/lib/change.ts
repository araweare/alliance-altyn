import type { ExternalIndicator } from '@/shared/api';
import { formatNumber, formatScore } from '@/shared/lib';

/** Знаков после запятой по величине значения */
export function indicatorDigits(value: number) {
  return Math.abs(value) >= 1000 ? 0 : Math.abs(value) >= 10 ? 1 : 2;
}

export function formatIndicatorValue(indicator: ExternalIndicator) {
  return formatNumber(indicator.value, indicatorDigits(indicator.value));
}

/**
 * Изменение за неделю. Проценты понятны для цен. Для снега и температуры показываем разницу:
 * с 10 до 1,5 см — это «−8,5 см», а не «−85%».
 */
export function formatIndicatorChange({ value, previousValue, unit }: ExternalIndicator) {
  const change = value - previousValue;
  if (/°|^см$/.test(unit) || !previousValue) return `${formatScore(change)} ${unit}`;
  return `${formatScore((change / Math.abs(previousValue)) * 100)}%`;
}

/** Цвет — по вкладу в индекс, а не по направлению: рост цены топлива — минус для компании. */
export function indicatorTone(indicator: ExternalIndicator) {
  if (indicator.contribution < 0) return 'avariya' as const;
  if (indicator.contribution > 0) return 'norma' as const;
  return 'gray600' as const;
}
