import { formatDistanceToNowStrict } from 'date-fns';
import { ru } from 'date-fns/locale';

const MINUS = '−';

function withSign(text: string, value: number, plus: boolean) {
  const unsigned = text.replace(/^[-−]/, '');
  if (value < 0) return `${MINUS}${unsigned}`;
  if (value > 0 && plus) return `+${unsigned}`;
  return unsigned;
}

/** Значение индекса или вклада: «−2,4», «+0,6», «0,0». Типографский минус, запятая. */
export function formatScore(value: number, { digits = 1, plus = true } = {}) {
  const rounded = Number(value.toFixed(digits));
  const text = new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Math.abs(rounded));
  return withSign(text, rounded, plus);
}

/** Обычное число с разрядами: «4 412», «87,9». */
export function formatNumber(value: number, digits = 0) {
  return withSign(
    new Intl.NumberFormat('ru-RU', { maximumFractionDigits: digits }).format(Math.abs(value)),
    value,
    false,
  );
}

/** «87%» из 0,87 */
export function formatPercent(share: number) {
  return `${Math.round(share * 100)}%`;
}

/** «5 минут назад», «2 часа назад» */
export function formatAgo(iso: string) {
  return formatDistanceToNowStrict(new Date(iso), { locale: ru, addSuffix: true });
}

/** «14:05» */
export function formatTime(iso: string) {
  return new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso),
  );
}

/** «9 дек.» — для подписей осей */
export function formatShortDay(iso: string) {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(new Date(iso));
}

/** «9 декабря» */
export function formatDay(iso: string) {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(new Date(iso));
}

/** Склонение: plural(5, ['событие', 'события', 'событий']) → «событий» */
export function plural(count: number, forms: readonly [string, string, string]) {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return forms[2];
  if (n1 > 1 && n1 < 5) return forms[1];
  if (n1 === 1) return forms[0];
  return forms[2];
}
