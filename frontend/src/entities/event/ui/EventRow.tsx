import type { NewsEvent } from '@/shared/api';
import { cn, formatAgo, plural } from '@/shared/lib';

import { SCOPE_LABELS } from '../lib/top-risk';
import { ImpactMark } from './ImpactScale';
import { SourceLink } from './SourceLink';

interface EventRowProps {
  event: NewsEvent;
  onOpen: (id: string) => void;
  className?: string;
}

/**
 * Строка события на обзоре: заголовок, влияние словами, ссылка на новость и время.
 * Кнопка — сам заголовок, а нажать можно на всю строку (after:inset-0). Ссылка лежит поверх неё:
 * вкладывать ссылку в кнопку нельзя.
 */
export function EventRow({ event, onOpen, className }: EventRowProps) {
  return (
    <div className={cn('group relative px-3 py-4', className)}>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <button
          type="button"
          onClick={() => onOpen(event.id)}
          className="cursor-pointer text-left text-body text-white outline-none group-hover:text-yellow-soft after:absolute after:inset-0 after:rounded-md after:transition-colors after:duration-150 group-hover:after:bg-white/5 focus-visible:after:outline-2 focus-visible:after:outline-orange"
        >
          {event.title}
        </button>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-gray-500">
          <ImpactMark value={event.impact} className="text-gray-300" />
          {/* Поля увеличивают область нажатия пальцем и не сдвигают строку */}
          <SourceLink source={event.source} className="relative z-1 -my-2 py-2" />
          <span>{formatAgo(event.publishedAt)}</span>
          <span>{event.geo?.place ?? SCOPE_LABELS[event.scope]}</span>
          {event.articles ? (
            <span>
              {event.articles.length}{' '}
              {plural(event.articles.length, ['публикация', 'публикации', 'публикаций'])}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
