import type {
  DepartmentId,
  DepartmentIndex,
  ExternalIndicator,
  ImpactIndexSnapshot,
  NewsEvent,
  PipelineStatus,
  Recommendation,
} from '../contract';

/** Точка истории в файле: время в мс, индекс, сумма плюсов, сумма минусов */
type PackedPoint = [at: number, value: number, positive: number, negative: number];
type PackedIndex = Omit<ImpactIndexSnapshot, 'history'> & { history: PackedPoint[] };

export interface SnapshotData {
  /** Когда сделан снимок */
  at: string;
  /** Чувствительность индекса из pipeline/params.json */
  K: number;
  index: Record<'company' | DepartmentId, PackedIndex>;
  departments: DepartmentIndex[];
  events: NewsEvent[];
  indicators: ExternalIndicator[];
  recommendations: Recommendation[];
  pipeline: PipelineStatus;
}

/**
 * Снимок настоящих данных из news.db. Файл пишет pipeline/src/export.ts, руками не править.
 * Грузим отдельным куском: когда работает сервер, он не нужен.
 */
export const loadSnapshot = (): Promise<SnapshotData> =>
  import('./data.json').then((module) => module.default as unknown as SnapshotData);

export function unpackIndex({ history, ...index }: PackedIndex, from: number): ImpactIndexSnapshot {
  return {
    ...index,
    history: history
      .filter(([at]) => at >= from)
      .map(([at, value, positive, negative]) => ({
        at: new Date(at).toISOString(),
        value,
        positive,
        negative,
      })),
  };
}
