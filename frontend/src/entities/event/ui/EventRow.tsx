import { ExternalLink } from 'lucide-react';

import type { NewsEvent } from '@/shared/api';
import { cn, formatAgo, plural } from '@/shared/lib';

import { SCOPE_LABELS, topRisk } from '../lib/top-risk';
import { ImpactScore } from './ImpactScore';

interface EventRowProps {
  event: NewsEvent;
  onOpen: (id: string) => void;
  /** Короче: без объяснения (для обзора) */
  compact?: boolean;
  className?: string;
}

/**
 * Строка ленты событий: оценка, заголовок, почему так, источник и время.
 * Ссылка на новость — соседний элемент: ссылку нельзя вкладывать в кнопку.
 */
export function EventRow({ event, onOpen, compact = false, className }: EventRowProps) {
  const risk = topRisk(event);
  return (
    <div className={cn('flex items-start gap-1', className)}>
      <button
        type="button"
        onClick={() => onOpen(event.id)}
        className={cn(
          'group flex min-w-0 flex-1 cursor-pointer items-start gap-5 rounded-md px-3 py-4 text-left transition-colors duration-150',
          'hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange',
        )}
      >
        <ImpactScore value={event.impact} />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-body text-white group-hover:text-yellow-soft">{event.title}</span>
          {compact ? null : (
            <span className="line-clamp-2 text-body-sm text-gray-400">{event.explanation}</span>
          )}
          <span className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-gray-500">
            <span>{event.source.name}</span>
            <span>{formatAgo(event.publishedAt)}</span>
            <span>{event.geo?.place ?? SCOPE_LABELS[event.scope]}</span>
            {event.articles ? (
              <span>
                {event.articles.length}{' '}
                {plural(event.articles.length, ['публикация', 'публикации', 'публикаций'])}
              </span>
            ) : null}
            {risk ? (
              <span className={risk.level >= 4 ? 'text-orange' : undefined}>
                {risk.label} риск {risk.level}/5
              </span>
            ) : null}
          </span>
        </span>
      </button>
      {event.source.url ? (
        <a
          href={event.source.url}
          target="_blank"
          rel="noreferrer"
          aria-label={`Открыть новость в источнике: ${event.source.name}`}
          title="Открыть новость"
          className="mt-3 flex size-9 flex-none items-center justify-center rounded-md text-gray-500 transition-colors duration-150 hover:bg-white/5 hover:text-yellow focus-visible:outline-2 focus-visible:outline-orange"
        >
          <ExternalLink aria-hidden className="size-4" />
        </a>
      ) : null}
    </div>
  );
}
