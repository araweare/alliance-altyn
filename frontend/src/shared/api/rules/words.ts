/**
 * Слова для правил пишем почти как в словаре: «трасс*» — любое окончание, «закон» — только это
 * слово. Границы слов обязательны: иначе «закон» находится в «закончился», а «сель» в «сельский».
 */
export function any(...stems: string[]) {
  const body = stems
    .map((stem) => stem.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '\\p{L}*'))
    .join('|');
  return new RegExp(`(?<![\\p{L}\\d])(?:${body})(?![\\p{L}\\d])`, 'iu');
}

/** Одинаковый вид для поиска: «ё» как «е», любое тире как дефис без пробелов */
export function normalize(text: string) {
  return text
    .replace(/ё/g, 'е')
    .replace(/Ё/g, 'Е')
    .replace(/\s*[—–-]\s*/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}
