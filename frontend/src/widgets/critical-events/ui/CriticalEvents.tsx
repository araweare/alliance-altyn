'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { EventRow, eventQueries } from '@/entities/event';
import { useOpenEvent } from '@/features/open-event';
import { useSelectedDepartment } from '@/features/select-department';
import { PERIOD_LABELS, useSelectedPeriod } from '@/features/select-period';
import { ROUTES } from '@/shared/config';
import { plural } from '@/shared/lib';
import { Skeleton } from '@/shared/ui';

/** Самые сильные события за период: то, что руководитель должен знать. */
export function CriticalEvents({ limit = 5 }: { limit?: number }) {
  const period = useSelectedPeriod();
  const department = useSelectedDepartment();
  const openEvent = useOpenEvent();
  const { data } = useQuery(eventQueries.list({ period, department }));
  const relevant = data?.filter((e) => e.impact !== 0) ?? [];

  return (
    <div className="flex h-full flex-col">
      <h2 className="text-h4 text-white">Главные события {PERIOD_LABELS[period].long}</h2>
      <p className="mt-1 text-body-sm text-gray-500">
        {data
          ? `${relevant.length} ${plural(relevant.length, ['событие касается', 'события касаются', 'событий касаются'])} компании, сначала самые сильные`
          : 'Загружаем события'}
      </p>
      <div className="-mx-3 mt-4 flex flex-col">
        {data
          ? relevant
              .slice(0, limit)
              .map((event) => <EventRow key={event.id} event={event} onOpen={openEvent} compact />)
          : Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="mx-3 my-3 h-12" />)}
      </div>
      <Link
        href={ROUTES.events}
        className="mt-auto self-start pt-4 text-body-sm text-yellow hover:text-yellow-hover"
      >
        Вся лента событий
      </Link>
    </div>
  );
}
