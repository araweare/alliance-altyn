import type { PipelineSource, SourceStatus } from '@/shared/api';

export const SOURCE_STATUS_LABELS: Record<SourceStatus, string> = {
  ok: 'Работает',
  delayed: 'С задержкой',
  down: 'Недоступен',
};

export const SOURCE_KIND_LABELS: Record<PipelineSource['kind'], string> = {
  news: 'Новости',
  indicator: 'Показатели',
  weather: 'Погода',
};

/** Три слоя системы, как в CONCEPT.md */
export const PIPELINE_STAGES = [
  { id: 'collect', label: 'Сбор', about: 'Новостные сайты, ведомства, курсы, погода' },
  { id: 'process', label: 'Обработка', about: 'Правила, классификатор, LLM' },
  { id: 'output', label: 'Выход', about: 'Оценки, индекс, советы, дайджест' },
] as const;
