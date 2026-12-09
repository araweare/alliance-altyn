import type { DepartmentId } from '@/entities/department/@x/event';

/** Тон новости для компании (Уровень 1, п. 1). */
export type Tone = 'positive' | 'neutral' | 'negative';

/** Пять категорий риска (Приложение 2 кейса). */
export type RiskCategory = 'economic' | 'political' | 'social' | 'technological' | 'natural';

/** Сила влияния внутри категории: 0 «не касается» … 5 «может остановить работу». */
export type RiskLevel = 0 | 1 | 2 | 3 | 4 | 5;

/** Оценка влияния на компанию: минус риск, плюс возможность, 0 не о компании. */
export type ImpactScore = -5 | -4 | -3 | -2 | -1 | 0 | 1 | 2 | 3 | 4 | 5;

/** Где событие: на месторождении и в регионе, по стране или в мире. */
export type EventScope = 'local' | 'national' | 'global';

export interface EventSource {
  name: string;
  url?: string;
}

export interface EventGeo {
  lat: number;
  lon: number;
  /** Например «Перевал Тоо-Ашуу» */
  place: string;
}

/** Оценённое событие: вход (новость) и выход системы (оценки). */
export interface NewsEvent {
  id: string;
  title: string;
  text: string;
  source: EventSource;
  /** ISO 8601 */
  publishedAt: string;
  scope: EventScope;
  geo?: EventGeo;

  tone: Tone;
  risks: Record<RiskCategory, RiskLevel>;
  impact: ImpactScore;
  /** Короткое объяснение словами, почему система так решила */
  explanation: string;
  departments: DepartmentId[];
}
