import type { NewsEvent } from '@/shared/api';
import { cn, formatAgo } from '@/shared/lib';

import { SCOPE_LABELS, topRisk } from '../lib/top-risk';
import { ImpactScore } from './ImpactScore';

interface EventRowProps {
  event: NewsEvent;
  onOpen: (id: string) => void;
  /** Короче: без объяснения (для обзора) */
  compact?: boolean;
  className?: string;
}

/** Строка ленты событий: оценка, заголовок, почему так, источник и время. */
export function EventRow({ event, onOpen, compact = false, className }: EventRowProps) {
  const risk = topRisk(event);
  return (
    <button
      type="button"
      onClick={() => onOpen(event.id)}
      className={cn(
        'group flex w-full cursor-pointer items-start gap-5 rounded-md px-3 py-4 text-left transition-colors duration-150',
        'hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange',
        className,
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
          {risk ? (
            <span className={risk.level >= 4 ? 'text-orange' : undefined}>
              {risk.label} риск {risk.level}/5
            </span>
          ) : null}
        </span>
      </span>
    </button>
  );
}
