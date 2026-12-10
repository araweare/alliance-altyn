import type { PipelineSource, PipelineStatus, SourceStatus } from '@/shared/api';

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

/** Кто сейчас оценивает новости. Внешняя LLM не обязательна: своя модель и правила работают без неё. */
export function assessorStatus({ llmAvailable, model }: PipelineStatus) {
  if (llmAvailable) return { label: 'LLM на связи', isReady: true };
  if (model === 'ready') return { label: 'Оценивает своя модель', isReady: true };
  if (model === 'loading')
    return { label: 'Модель загружается, оценивают правила', isReady: false };
  return { label: 'Оценивают правила', isReady: false };
}

/** Три слоя системы, как в CONCEPT.md */
export const PIPELINE_STAGES = [
  { id: 'collect', label: 'Сбор', about: 'Новостные сайты, золото, курс, дизель, снег' },
  { id: 'process', label: 'Обработка', about: 'Своя модель, правила, склейка повторов' },
  { id: 'output', label: 'Выход', about: 'Оценки, индекс компании и подразделений, советы' },
] as const;
