'use client';

import { useQuery } from '@tanstack/react-query';

import { DEPARTMENTS_BY_ID } from '@/entities/department';
import { eventQueries } from '@/entities/event';
import {
  RECOMMENDATION_URGENCY,
  RecommendationCard,
  recommendationQueries,
  type Recommendation,
  type RecommendationUrgency,
} from '@/entities/recommendation';
import { useOpenEvent } from '@/features/open-event';
import { useSelectedDepartment } from '@/features/select-department';
import { plural } from '@/shared/lib';
import { CrossCell, CrossGrid, SectionTitle, Skeleton } from '@/shared/ui';

const GROUPS: { urgency: RecommendationUrgency; title: string }[] = [
  { urgency: 'now', title: 'В ближайшие часы' },
  { urgency: 'today', title: 'Сегодня' },
  { urgency: 'week', title: 'На этой неделе' },
];

/** Все действующие советы, по срочности. У каждого — события-основания, их можно открыть. */
export function AdviceBoard() {
  const department = useSelectedDepartment();
  const openEvent = useOpenEvent();
  const { data } = useQuery(recommendationQueries.list({ department }));
  const { data: events } = useQuery(eventQueries.list({ period: '30d' }));

  const titles = new Map(events?.map((e) => [e.id, e.title]));
  const basisOf = (r: Recommendation) =>
    events
      ? r.eventIds.flatMap((id) => (titles.has(id) ? [{ id, title: titles.get(id)! }] : []))
      : undefined;

  if (!data) {
    return (
      <div className="grid gap-10 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-72" />
        ))}
      </div>
    );
  }

  if (!data.length) {
    return (
      <p className="max-w-xl text-subtitle text-gray-400">
        Для выбранного подразделения сейчас нет советов. Выберите «Вся компания», чтобы увидеть все.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-20">
      {GROUPS.map(({ urgency, title }) => {
        const items = data
          .filter((r) => r.urgency === urgency)
          .sort((a, b) => b.confidence - a.confidence);
        if (!items.length) return null;
        return (
          <section key={urgency} aria-label={title}>
            <SectionTitle
              onDark
              aside={
                <span className="text-caption text-gray-500">
                  {items.length} {plural(items.length, ['совет', 'совета', 'советов'])}
                </span>
              }
            >
              {title}
            </SectionTitle>
            <CrossGrid tone="dark" className="mt-(--gutter)" minHeight="20rem">
              {items.map((r) => (
                <CrossCell key={r.id} span={3} interactive>
                  <RecommendationCard
                    recommendation={r}
                    departments={r.departments.map((id) => DEPARTMENTS_BY_ID[id].short)}
                    basis={basisOf(r)}
                    onOpenEvent={openEvent}
                  />
                </CrossCell>
              ))}
            </CrossGrid>
          </section>
        );
      })}
      <p className="text-caption text-gray-500">
        Срочность:{' '}
        {Object.values(RECOMMENDATION_URGENCY)
          .map((u) => u.label.toLowerCase())
          .join(', ')}
        . Советы от LLM проверяйте по событиям-основаниям.
      </p>
    </div>
  );
}
