'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { DEPARTMENTS_BY_ID } from '@/entities/department';
import {
  RECOMMENDATION_KINDS,
  RECOMMENDATION_URGENCY,
  recommendationQueries,
} from '@/entities/recommendation';
import { useCompletedAdvice } from '@/features/complete-advice';
import { useSelectedDepartment } from '@/features/select-department';
import { ROUTES } from '@/shared/config';
import { cn } from '@/shared/lib';
import { Skeleton } from '@/shared/ui';

/** Короткий список того, что нужно решить сегодня, со ссылкой на все советы. */
export function TodayAdvice() {
  const department = useSelectedDepartment();
  const completed = useCompletedAdvice();
  const { data } = useQuery(recommendationQueries.list({ department }));

  // Срочное вперёд; внутри одной срочности бэкенд уже поставил первым совет по самому влиятельному событию
  // Сделанное уже не нужно показывать
  const advice = (data ?? [])
    .filter((r) => !completed.includes(r.id))
    .toSorted(
      (a, b) => RECOMMENDATION_URGENCY[a.urgency].order - RECOMMENDATION_URGENCY[b.urgency].order,
    );
  const urgent = advice.filter((r) => r.urgency !== 'week').length;

  return (
    <div className="flex h-full flex-col">
      <h2 className="text-h4 text-white">
        {data && !urgent ? 'Что сделать на этой неделе' : 'Что сделать сегодня'}
      </h2>
      <p className="mt-1 text-body-sm text-gray-500">
        {!data
          ? 'Загружаем советы'
          : urgent
            ? `${urgent} из ${advice.length} советов срочные`
            : advice.length
              ? 'Срочных советов нет'
              : 'Все советы сделаны'}
      </p>

      <ol className="mt-6 flex flex-col">
        {data
          ? advice.slice(0, 4).map((r) => (
              <li key={r.id} className="border-t border-white/10 first:border-t-0">
                <Link
                  href={`${ROUTES.advice}#${r.id}`}
                  className="group flex flex-col gap-1.5 rounded-sm py-4 focus-visible:outline-2 focus-visible:outline-orange"
                >
                  <span className="flex items-center gap-2 text-caption text-gray-500">
                    <span
                      aria-hidden
                      className={cn('size-1.5 rounded-pill', RECOMMENDATION_KINDS[r.kind].dot)}
                    />
                    <span className="text-gray-300">{RECOMMENDATION_KINDS[r.kind].label}</span>
                    <span className={r.urgency === 'now' ? 'text-orange' : undefined}>
                      {RECOMMENDATION_URGENCY[r.urgency].label.toLowerCase()}
                    </span>
                  </span>
                  <span className="text-body text-white group-hover:text-yellow-soft">
                    {r.title}
                  </span>
                  <span className="text-caption text-gray-500">
                    {r.departments.map((id) => DEPARTMENTS_BY_ID[id].short).join(', ')}
                  </span>
                </Link>
              </li>
            ))
          : Array.from({ length: 3 }, (_, i) => (
              <li key={i} className="flex flex-col gap-2 py-4">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-5 w-full" />
              </li>
            ))}
      </ol>

      <Link
        href={ROUTES.advice}
        className="mt-auto self-start pt-4 text-body-sm text-yellow hover:text-yellow-hover"
      >
        Все советы
      </Link>
    </div>
  );
}
