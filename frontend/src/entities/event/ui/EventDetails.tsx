import { Cpu, ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';

import type { NewsEvent } from '@/shared/api';
import { formatAgo, formatDay, formatPercent, formatTime } from '@/shared/lib';
import { Badge, Tag } from '@/shared/ui';

import { METHOD_LABELS, SCOPE_LABELS } from '../lib/top-risk';
import { TONE_LABELS } from '../model/risk-categories';
import { ImpactScore } from './ImpactScore';
import { RiskBars } from './RiskBars';

interface EventDetailsProps {
  event: NewsEvent;
  /** Названия подразделений даёт слой выше */
  departments: string[];
  /** Что ещё показать внизу: связанные советы, вклад в индекс */
  footer?: ReactNode;
}

/** Полная карточка события: что случилось, оценка и объяснение, кого касается, кто оценил. */
export function EventDetails({ event, departments, footer }: EventDetailsProps) {
  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-4">
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-gray-500">
          <span>{event.source.name}</span>
          <span>
            {formatDay(event.publishedAt)}, {formatTime(event.publishedAt)} (
            {formatAgo(event.publishedAt)})
          </span>
          <span>{event.geo?.place ?? SCOPE_LABELS[event.scope]}</span>
        </p>
        {event.isDemo ? (
          <Badge status="muted" dot={false} className="self-start">
            Моковые данные
          </Badge>
        ) : null}
        <h2 className="text-h3 text-balance text-white">{event.title}</h2>
        <p className="text-body text-gray-300">{event.text}</p>
        {event.source.url ? (
          <a
            href={event.source.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 self-start text-body-sm text-yellow hover:text-yellow-hover"
          >
            Открыть новость <ExternalLink aria-hidden className="size-3.5" />
          </a>
        ) : null}
      </header>

      <section className="flex flex-col gap-4 rounded-lg bg-white/4 p-5 sm:flex-row sm:gap-5">
        <ImpactScore value={event.impact} size="lg" />
        <div className="flex flex-col gap-2">
          <span className="text-caption text-gray-500">
            Влияние на компанию · тональность {TONE_LABELS[event.tone].toLowerCase()}
          </span>
          <p className="text-body text-white">{event.explanation}</p>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h3 className="text-body-sm text-gray-500">Категории риска</h3>
        <RiskBars risks={event.risks} />
      </section>

      {departments.length ? (
        <section className="flex flex-col gap-4">
          <h3 className="text-body-sm text-gray-500">Кого касается</h3>
          <div className="flex flex-wrap gap-2">
            {departments.map((name) => (
              <Tag key={name} variant="muted">
                {name}
              </Tag>
            ))}
          </div>
        </section>
      ) : null}

      <section className="flex items-center gap-3 text-body-sm text-gray-400">
        <Cpu aria-hidden className="size-4 text-gray-500" />
        Оценили:{' '}
        {event.assessment.methods
          .map((m) =>
            m === 'llm' && event.assessment.model
              ? `${METHOD_LABELS[m]} (${event.assessment.model})`
              : METHOD_LABELS[m],
          )
          .join(', ')}
        . Уверенность {formatPercent(event.assessment.confidence)}
      </section>

      {footer}
    </article>
  );
}
