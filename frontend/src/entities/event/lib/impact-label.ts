const STRENGTH = {
  risk: [
    '',
    'Слабый риск',
    'Умеренный риск',
    'Заметный риск',
    'Серьёзный риск',
    'Угроза остановки',
  ],
  chance: [
    '',
    'Небольшая выгода',
    'Умеренная выгода',
    'Заметная выгода',
    'Крупная выгода',
    'Исключительная выгода',
  ],
} as const;

/** Оценка −5…+5 словами: руководителю «умеренный риск» понятнее, чем «−2». */
export function impactLabel(impact: number) {
  if (!impact) return 'Без влияния';
  return STRENGTH[impact < 0 ? 'risk' : 'chance'][Math.min(5, Math.abs(impact))]!;
}
