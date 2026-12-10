'use client';

import { useQuery } from '@tanstack/react-query';

import { DEPARTMENTS_BY_ID, type DepartmentId } from '@/entities/department';
import { EventDetails, eventQueries } from '@/entities/event';
import { indexQueries, ScoreDelta } from '@/entities/impact-index';
import { RECOMMENDATION_KINDS, recommendationQueries } from '@/entities/recommendation';
import type { Period } from '@/shared/api';
import { Skeleton } from '@/shared/ui';

interface EventCardProps {
  eventId: string;
  period: Period;
  department: DepartmentId | undefined;
}

/** Событие целиком: оценка, кого касается, вклад в индекс и советы по нему. */
export function EventCard({ eventId, period, department }: EventCardProps) {
  const { data: event } = useQuery(eventQueries.detail(eventId));
  const { data: advice } = useQuery(recommendationQueries.list());
  const { data: index } = useQuery(indexQueries.snapshot({ period, department }));

  const related = advice?.filter((r) => r.eventIds.includes(eventId)) ?? [];
  const contribution = index?.contributions.find((c) => c.kind === 'event' && c.refId === eventId);

  if (!event) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  return (
    <EventDetails
      event={event}
      departments={event.departments.map((id) => DEPARTMENTS_BY_ID[id].name)}
      footer={
        <>
          {contribution ? (
            <section className="flex items-baseline gap-3 border-t border-white/10 pt-6 text-body-sm text-gray-400">
              Вклад в индекс сейчас
              <ScoreDelta value={contribution.delta} digits={2} className="text-h4" />
            </section>
          ) : null}
          {related.length ? (
            <section className="flex flex-col gap-3 border-t border-white/10 pt-6">
              <h3 className="text-body-sm text-gray-500">Советы по этому событию</h3>
              {related.map((r) => (
                <div key={r.id} className="rounded-md bg-white/4 p-4">
                  <span className="text-caption text-orange">
                    {RECOMMENDATION_KINDS[r.kind].label}
                  </span>
                  <p className="mt-1 text-body text-white">{r.title}</p>
                  <p className="mt-1 text-body-sm text-gray-400">{r.how}</p>
                </div>
              ))}
            </section>
          ) : null}
        </>
      }
    />
  );
}
