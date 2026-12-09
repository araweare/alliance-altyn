/** Точка индекса во времени (Уровень 2 кейса). */
export interface IndexPoint {
  /** ISO 8601 */
  at: string;
  /** −5 … +5 */
  value: number;
}

/** Что сдвинуло индекс: событие или внешний показатель. */
export interface IndexContribution {
  kind: 'event' | 'indicator';
  /** id события или показателя */
  refId: string;
  label: string;
  /** Вклад с учётом веса и затухания, в пунктах шкалы */
  delta: number;
}

export interface ImpactIndexSnapshot {
  value: number;
  /** ISO 8601 */
  at: string;
  history: IndexPoint[];
  contributions: IndexContribution[];
}
