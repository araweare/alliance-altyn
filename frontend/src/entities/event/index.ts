export { eventQueries } from './api/event-queries';
export { METHOD_LABELS, SCOPE_LABELS, topRisk } from './lib/top-risk';
export { RISK_CATEGORIES, RISK_LEVEL_HINTS, TONE_LABELS } from './model/risk-categories';
export type { RiskCategoryInfo } from './model/risk-categories';
export { EventDetails } from './ui/EventDetails';
export { EventRow } from './ui/EventRow';
export { ImpactScore } from './ui/ImpactScore';
export { RiskBars } from './ui/RiskBars';
export { SourceLink } from './ui/SourceLink';
export type {
  Assessment,
  AssessmentMethod,
  EventGeo,
  EventScope,
  EventSource,
  ImpactScore as ImpactScoreValue,
  NewsEvent,
  RiskCategory,
  RiskLevel,
  Tone,
} from '@/shared/api';
