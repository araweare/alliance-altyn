/** Внешний показатель, который входит в индекс: цена золота, курс, тариф, погода на перевале. */
export interface ExternalIndicator {
  id: string;
  name: string;
  /** Например «$/унц.», «сом/$», «°C» */
  unit: string;
  value: number;
  previousValue: number;
  /** ISO 8601 */
  updatedAt: string;
  /** Вклад показателя в индекс за период, в пунктах шкалы −5…+5 */
  contribution: number;
  history?: { at: string; value: number }[];
}
