import type {
  DepartmentId,
  EventScope,
  EventSource,
  ImpactScore,
  RecommendationKind,
  RecommendationUrgency,
  RiskCategory,
  RiskLevel,
  Tone,
} from '../contract';
import rows from './db-events.json';

/**
 * Топ-50 новостей из базы altyn по значимости, силе влияния и релевантности отделам,
 * с оценками модели. Выгружены 9 декабря 2026 года; hoursAgo считается от момента выгрузки,
 * чтобы на моках новости оставались свежими.
 */
export interface DbEvent {
  id: string;
  hoursAgo: number;
  title: string;
  text: string;
  source: EventSource;
  scope: EventScope;
  tone: Tone;
  risks: Record<RiskCategory, RiskLevel>;
  impact: ImpactScore;
  explanation: string;
  departments: DepartmentId[];
  confidence: number;
  advice?: { title: string; kind: RecommendationKind; urgency: RecommendationUrgency };
}

export const DB_EVENTS = rows as DbEvent[];
