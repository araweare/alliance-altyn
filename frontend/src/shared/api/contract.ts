/**
 * Контракт между фронтом и бэкендом.
 *
 * Бэкенд (слой «Выход» после сбора и обработки) отдаёт данные в этом формате по эндпоинтам из ENDPOINTS.
 * Фронт работает на бэкенде, если GET /api/health ответил OK, иначе на моках (shared/api/mock)
 * с теми же типами. Даты — строки ISO 8601.
 */

// ─── Справочники (Приложения 1 и 2 кейса) ───────────────────────────────────

export type DepartmentId =
  | 'mine'
  | 'plant'
  | 'energy'
  | 'assets'
  | 'geotech'
  | 'construction'
  | 'procurement'
  | 'finance'
  | 'hr'
  | 'safety'
  | 'ecology'
  | 'gr-pr'
  | 'security'
  | 'it'
  | 'analytics'
  | 'medical'
  | 'camp'
  | 'management';

export type RiskCategory = 'economic' | 'political' | 'social' | 'technological' | 'natural';

/** 0 «не касается» … 5 «может остановить работу» */
export type RiskLevel = 0 | 1 | 2 | 3 | 4 | 5;

/** −5 … +5: минус риск, плюс возможность, 0 не о компании */
export type ImpactScore = -5 | -4 | -3 | -2 | -1 | 0 | 1 | 2 | 3 | 4 | 5;

export type Tone = 'positive' | 'neutral' | 'negative';

/** Месторождение и регион, страна или мир */
export type EventScope = 'local' | 'national' | 'global';

// ─── Событие (Уровень 1) ────────────────────────────────────────────────────

/** Кто поставил оценку: наши правила, наш классификатор, внешняя LLM. */
export type AssessmentMethod = 'rules' | 'classifier' | 'llm';

export interface Assessment {
  methods: AssessmentMethod[];
  /** 0 … 1 */
  confidence: number;
  /** Какая LLM оценила, если оценивала: например, gemini-flash-latest */
  model?: string;
}

export interface EventSource {
  name: string;
  url?: string;
}

export interface EventGeo {
  lat: number;
  lon: number;
  place: string;
}

export interface NewsEvent {
  id: string;
  title: string;
  text: string;
  source: EventSource;
  publishedAt: string;
  scope: EventScope;
  geo?: EventGeo;

  tone: Tone;
  risks: Record<RiskCategory, RiskLevel>;
  impact: ImpactScore;
  /** Короткое объяснение словами, почему система так решила */
  explanation: string;
  departments: DepartmentId[];
  assessment: Assessment;
  /** Придуманное событие из моков фронта, в интерфейсе с пометкой «Моковые данные». Бэкенд не присылает */
  isDemo?: boolean;
}

// ─── Индекс (Уровень 2) ─────────────────────────────────────────────────────

/** Уровень обстановки по значению индекса */
export type IndexLevel = 'favorable' | 'calm' | 'attention' | 'reaction';

export interface IndexPoint {
  at: string;
  /** −5 … +5 */
  value: number;
}

export interface IndexContribution {
  kind: 'event' | 'indicator';
  /** id события или показателя */
  refId: string;
  label: string;
  /** Вклад с учётом веса и затухания, в пунктах шкалы; сумма вкладов = value */
  delta: number;
}

export interface ImpactIndexSnapshot {
  at: string;
  value: number;
  level: IndexLevel;
  change24h: number;
  change7d: number;
  history: IndexPoint[];
  /** Отсортированы по |delta| по убыванию */
  contributions: IndexContribution[];
}

// ─── Внешние показатели ─────────────────────────────────────────────────────

export interface ExternalIndicator {
  id: string;
  name: string;
  /** «$/унц.», «сом/г», «°C» */
  unit: string;
  value: number;
  previousValue: number;
  updatedAt: string;
  /** Вклад в индекс, в пунктах шкалы */
  contribution: number;
  /** Каких подразделений касается */
  departments: DepartmentId[];
  history: IndexPoint[];
}

// ─── Советы модели ──────────────────────────────────────────────────────────

/** avoid — не делать; prepare — подготовиться; opportunity — воспользоваться; check — проверить */
export type RecommendationKind = 'avoid' | 'prepare' | 'opportunity' | 'check';

/** now — в ближайшие часы; today — сегодня; week — на этой неделе */
export type RecommendationUrgency = 'now' | 'today' | 'week';

export interface Recommendation {
  id: string;
  /** Действие в повелительном наклонении: «Перенести отправку груза в Бишкек» */
  title: string;
  /** Почему: факты из событий */
  rationale: string;
  kind: RecommendationKind;
  urgency: RecommendationUrgency;
  departments: DepartmentId[];
  /** События, из которых совет следует */
  eventIds: string[];
  createdAt: string;
  validUntil?: string;
  /** llm — внешняя модель; rules — наши шаблоны, работают и без LLM */
  generatedBy: 'llm' | 'rules';
  confidence: number;
}

// ─── Конвейер: сбор → обработка → выход ────────────────────────────────────

export type SourceStatus = 'ok' | 'delayed' | 'down';

export interface PipelineSource {
  id: string;
  name: string;
  kind: 'news' | 'indicator' | 'weather';
  status: SourceStatus;
  lastFetchAt: string;
  itemsToday: number;
}

export interface PipelineStatus {
  at: string;
  /** Собрано материалов за сутки */
  collected: number;
  /** Касаются компании */
  relevant: number;
  /** Оценено */
  assessed: number;
  /** Подготовлено советов */
  recommendations: number;
  llmAvailable: boolean;
  sources: PipelineSource[];
}

// ─── Запросы ────────────────────────────────────────────────────────────────

export type Period = '7d' | '30d';

export interface IndexQuery {
  period: Period;
  /** Индекс по событиям одного подразделения; без него — по компании */
  department?: DepartmentId;
}

export interface EventsQuery {
  period: Period;
  category?: RiskCategory;
  department?: DepartmentId;
}

export interface RecommendationsQuery {
  department?: DepartmentId;
}

/** «Новость на вход» для демонстрации жюри */
export interface AssessRequest {
  title: string;
  text: string;
  source?: string;
  publishedAt?: string;
}

/** Почему новость оценила не LLM: закончился бесплатный лимит, модель не ответила, ключ не задан */
export type AssessFallback = 'quota' | 'unavailable' | 'not-configured';

/** Ответ на «новость на вход»: оценённое событие и, если LLM не сработала, причина */
export interface AssessResult extends NewsEvent {
  fallback?: AssessFallback;
}

export interface ApiClient {
  getIndex(query: IndexQuery): Promise<ImpactIndexSnapshot>;
  getEvents(query: EventsQuery): Promise<NewsEvent[]>;
  getEvent(id: string): Promise<NewsEvent>;
  getIndicators(): Promise<ExternalIndicator[]>;
  getRecommendations(query?: RecommendationsQuery): Promise<Recommendation[]>;
  getPipelineStatus(): Promise<PipelineStatus>;
  assess(request: AssessRequest): Promise<AssessResult>;
}

/** HTTP-эндпоинты бэкенда */
export const ENDPOINTS = {
  /** GET → текст «OK», если бэкенд и база доступны */
  health: '/api/health',
  /** GET ?period=7d|30d&department=… → ImpactIndexSnapshot */
  index: '/api/index',
  /** GET ?period=…&category=…&department=… → NewsEvent[] */
  events: '/api/events',
  /** GET → NewsEvent */
  event: (id: string) => `/api/events/${encodeURIComponent(id)}`,
  /** GET → ExternalIndicator[] */
  indicators: '/api/indicators',
  /** GET ?department=… → Recommendation[] (действующие сейчас) */
  recommendations: '/api/recommendations',
  /** GET → PipelineStatus */
  pipeline: '/api/pipeline/status',
  /** POST AssessRequest → AssessResult */
  assess: '/api/assess',
} as const;
