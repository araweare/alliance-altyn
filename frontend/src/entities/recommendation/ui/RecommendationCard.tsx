import { Cpu, ListChecks } from 'lucide-react';

import type { Recommendation, RecommendationKind } from '@/shared/api';
import { cn, formatPercent, plural } from '@/shared/lib';
import { Badge, Tag, type BadgeStatus } from '@/shared/ui';

import { GENERATED_BY_LABELS, RECOMMENDATION_KINDS, RECOMMENDATION_URGENCY } from '../model/labels';

const KIND_STATUS: Record<RecommendationKind, BadgeStatus> = {
  avoid: 'avariya',
  prepare: 'yellow',
  opportunity: 'norma',
  check: 'muted',
};

const URGENCY_COLOR = {
  now: 'text-orange',
  today: 'text-gray-300',
  week: 'text-gray-500',
} as const;

interface RecommendationCardProps {
  recommendation: Recommendation;
  /** Короткие названия подразделений, их даёт слой выше */
  departments: string[];
  /** События-основания с заголовками; без них покажем только количество */
  basis?: { id: string; title: string }[];
  onOpenEvent?: (id: string) => void;
  className?: string;
}

/** Совет: что и как сделать, почему, кто отвечает и насколько система уверена в событии. */
export function RecommendationCard({
  recommendation: r,
  departments,
  basis,
  onOpenEvent,
  className,
}: RecommendationCardProps) {
  const eventsCount = r.eventIds.length;
  const SourceIcon = r.generatedBy === 'llm' ? Cpu : ListChecks;

  return (
    <article id={r.id} className={cn('flex h-full scroll-mt-32 flex-col', className)}>
      <header className="flex items-center justify-between gap-4">
        <Badge status={KIND_STATUS[r.kind]}>{RECOMMENDATION_KINDS[r.kind].label}</Badge>
        <span className={cn('text-label', URGENCY_COLOR[r.urgency])}>
          {RECOMMENDATION_URGENCY[r.urgency].label}
        </span>
      </header>

      <h3 className="mt-6 text-h4 text-balance text-white">{r.title}</h3>
      <p className="mt-3 text-body-sm text-gray-300">{r.how}</p>

      <span className="mt-5 text-caption text-gray-500">Почему</span>
      <p className="mt-1 line-clamp-4 text-body-sm text-gray-500">{r.rationale}</p>

      {basis?.length ? (
        <div className="mt-5 flex flex-col gap-1">
          <span className="text-caption text-gray-500">Основание</span>
          {basis.map((event) => (
            <button
              key={event.id}
              type="button"
              onClick={() => onOpenEvent?.(event.id)}
              className="cursor-pointer truncate text-left text-body-sm text-yellow-soft/80 underline decoration-white/20 underline-offset-4 hover:text-yellow-soft hover:decoration-yellow-soft"
            >
              {event.title}
            </button>
          ))}
        </div>
      ) : null}

      <footer className="mt-auto pt-6">
        {departments.length ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1.5 text-caption text-gray-500">Кто делает</span>
            {departments.map((name) => (
              <Tag key={name} variant="muted" className="px-2.5 py-1.5 text-caption">
                {name}
              </Tag>
            ))}
          </div>
        ) : null}
        <div className="mt-4 flex items-center justify-between gap-4 border-t border-white/10 pt-4 text-caption text-gray-500">
          <span className="inline-flex items-center gap-2">
            <SourceIcon aria-hidden className="size-3.5" />
            {GENERATED_BY_LABELS[r.generatedBy]} · {formatPercent(r.confidence)}
          </span>
          {basis?.length ? null : (
            <span>
              Основание: {eventsCount} {plural(eventsCount, ['событие', 'события', 'событий'])}
            </span>
          )}
        </div>
      </footer>
    </article>
  );
}
