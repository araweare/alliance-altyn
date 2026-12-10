/**
 * Контракт между фронтом и бэкендом.
 *
 * Бэкенд (pipeline/src/server.ts) отдаёт данные в этом формате по эндпоинтам из ENDPOINTS.
 * Фронт работает на бэкенде, если GET /api/health ответил OK, иначе на снимке настоящих данных
 * (shared/api/snapshot) с теми же типами. Даты — строки ISO 8601.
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

/** Одна публикация внутри события */
export interface ArticleRef {
  title: string;
  source: string;
  url?: string;
  publishedAt: string;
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
  /** Все публикации об этом событии, свежие первыми; есть, если их больше одной */
  articles?: ArticleRef[];
}

// ─── Индекс (Уровень 2) ─────────────────────────────────────────────────────

/** Уровень обстановки по значению индекса */
export type IndexLevel = 'favorable' | 'calm' | 'attention' | 'reaction';

export interface IndexPoint {
  at: string;
  /** −5 … +5 */
  value: number;
  /** Сумма положительных ΔI: сколько пунктов дают возможности */
  positive?: number;
  /** Сумма отрицательных ΔI: сколько пунктов отнимают риски */
  negative?: number;
}

export interface IndexContribution {
  kind: 'event' | 'indicator';
  /** id события или показателя */
  refId: string;
  label: string;
  /**
   * ΔI: насколько индекс был бы другим без этого события, в пунктах шкалы. Индекс насыщается
   * к ±5, поэтому сумма ΔI не равна value.
   */
  delta: number;
  /** Сколько публикаций в событии */
  articles?: number;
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

/** Индекс одного подразделения: та же формула, но только по событиям, которые его касаются */
export interface DepartmentIndex {
  department: DepartmentId;
  value: number;
  change24h: number;
  positive: number;
  negative: number;
  /** Сколько событий влияет сейчас */
  events: number;
  /** Событие с самым большим вкладом */
  top?: { refId: string; label: string; delta: number };
}

// ─── Внешние показатели ─────────────────────────────────────────────────────

export interface ExternalIndicator {
  id: string;
  name: string;
  /** «$/унц.», «сом/г», «°C» */
  unit: string;
  value: number;
  /** Значение 7 дней назад: с ним же показатель сравнивает индекс */
  previousValue: number;
  updatedAt: string;
  /** Вклад в индекс, в пунктах шкалы */
  contribution: number;
  /** Каких подразделений касается */
  departments: DepartmentId[];
  /** Откуда берём значение */
  source?: string;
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
  /** Как именно это сделать, одним-двумя предложениями */
  how: string;
  /** Почему: факты из событий */
  rationale: string;
  kind: RecommendationKind;
  urgency: RecommendationUrgency;
  /** Кто это делает, главный исполнитель первым */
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
  /** Наша модель оценки: готова, загружается или недоступна (тогда работают одни правила) */
  model?: 'ready' | 'loading' | 'unavailable';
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

/** Что новость делает с индексом: один и тот же момент с ней и без неё */
export interface AssessFlow {
  /** Нет, если новость не сохранена: сайт работает на снимке, без сервера */
  articleId?: number;
  /** 0 … 1, с 0,3 новость входит в индекс */
  relevant?: number;
  /** Сколько полных дней прошло с публикации: вклад новости за это время ослаб */
  ageDays: number;
  index: { before: number; after: number };
  /** Только подразделения, чей индекс изменился, сильнее всего затронутые первыми */
  departments: { department: DepartmentId; before: number; after: number }[];
  cluster?: {
    id: string;
    /** duplicate — перепечатка; story — продолжение истории; new — новое событие */
    joined: 'duplicate' | 'story' | 'new';
    /** Заголовок события, к которому присоединилась новость */
    title?: string;
    articles: number;
    /** Новость закрыла событие, его вклад быстро гаснет */
    isClosed: boolean;
  };
}

/** Ответ на «новость на вход»: оценённое событие и, если LLM не сработала, причина */
export interface AssessResult extends NewsEvent {
  fallback?: AssessFallback;
  /** Как новость меняет индекс */
  flow?: AssessFlow;
}

export interface ApiClient {
  getIndex(query: IndexQuery): Promise<ImpactIndexSnapshot>;
  getDepartments(): Promise<DepartmentIndex[]>;
  getEvents(query: EventsQuery): Promise<NewsEvent[]>;
  getEvent(id: string): Promise<NewsEvent>;
  getIndicators(): Promise<ExternalIndicator[]>;
  getRecommendations(query?: RecommendationsQuery): Promise<Recommendation[]>;
  getPipelineStatus(): Promise<PipelineStatus>;
  assess(request: AssessRequest): Promise<AssessResult>;
  /** Убрать введённую новость из индекса */
  removeAssessed(articleId: number): Promise<void>;
}

/** HTTP-эндпоинты бэкенда */
export const ENDPOINTS = {
  /** GET → текст «OK», если бэкенд и база доступны */
  health: '/api/health',
  /** GET ?period=7d|30d&department=… → ImpactIndexSnapshot */
  index: '/api/index',
  /** GET → DepartmentIndex[]: индекс каждого подразделения */
  departments: '/api/departments',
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
  /** DELETE: убрать введённую новость, индекс пересчитается */
  assessed: (articleId: number) => `/api/assess/${articleId}`,
} as const;
