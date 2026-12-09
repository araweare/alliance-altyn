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
 * Изменение к прошлому значению. Для температуры проценты бессмысленны (от −9 до −14 — это не «−55%»),
 * поэтому показываем градусы; для остального — проценты.
 */
export function formatIndicatorChange(indicator: ExternalIndicator) {
  const change = indicator.value - indicator.previousValue;
  if (indicator.unit.includes('°') || !indicator.previousValue) {
    return `${formatScore(change, { digits: 0 })} ${indicator.unit}`;
  }
  return `${formatScore((change / Math.abs(indicator.previousValue)) * 100, { digits: 1 })}%`;
}

/** Цвет — по вкладу в индекс, а не по направлению: рост цены топлива — минус для компании. */
export function indicatorTone(indicator: ExternalIndicator) {
  if (indicator.contribution < 0) return 'avariya' as const;
  if (indicator.contribution > 0) return 'norma' as const;
  return 'gray600' as const;
}
