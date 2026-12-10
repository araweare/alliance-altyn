'use client';

import { useQuery } from '@tanstack/react-query';
import { Activity, Newspaper } from 'lucide-react';
import Link from 'next/link';

import { indexQueries, ScoreDelta, type IndexContribution } from '@/entities/impact-index';
import { useOpenEvent } from '@/features/open-event';
import { useSelectedDepartment } from '@/features/select-department';
import { useSelectedPeriod } from '@/features/select-period';
import { ROUTES } from '@/shared/config';
import { cn, plural } from '@/shared/lib';
import { Skeleton } from '@/shared/ui';

/** Самые влиятельные события и показатели: насколько индекс был бы другим без каждого из них. */
export function IndexDrivers() {
  const period = useSelectedPeriod();
  const department = useSelectedDepartment();
  const { data } = useQuery(indexQueries.snapshot({ period, department }));

  const negative = data?.contributions.filter((c) => c.delta < 0).slice(0, 5) ?? [];
  const positive = data?.contributions.filter((c) => c.delta > 0).slice(0, 5) ?? [];
  const max = Math.max(0.01, ...(data?.contributions.map((c) => Math.abs(c.delta)) ?? []));

  return (
    <div className="flex h-full flex-col">
      <h2 className="text-h4 text-white">Что влияет сейчас</h2>
      <p className="mt-1 text-body-sm text-gray-500">
        На сколько пунктов индекс был бы другим без этого события.
      </p>
      {data ? (
        <div className="mt-6 flex flex-col gap-6">
          <Group title="Тянут вниз" items={negative} max={max} />
          {positive.length ? <Group title="Поддерживают" items={positive} max={max} /> : null}
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      )}
    </div>
  );
}

function Group({ title, items, max }: { title: string; items: IndexContribution[]; max: number }) {
  const openEvent = useOpenEvent();
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-caption text-gray-500">{title}</h3>
      <ul className="flex flex-col">
        {items.map((item) => {
          const content = (
            <>
              <span className="flex items-start gap-3">
                <ScoreDelta value={item.delta} digits={2} className="w-12 flex-none text-body-sm" />
                <span className="line-clamp-2 min-w-0 flex-1 text-body-sm text-gray-300 group-hover:text-white">
                  {item.label}
                </span>
                {item.kind === 'indicator' ? (
                  <Activity
                    aria-label="Показатель"
                    className="mt-0.5 size-3.5 flex-none text-gray-600"
                  />
                ) : item.articles && item.articles > 1 ? (
                  <span
                    className="mt-0.5 flex flex-none items-center gap-1 text-caption text-gray-500"
                    title={`${item.articles} ${plural(item.articles, ['публикация', 'публикации', 'публикаций'])} об этом событии`}
                  >
                    {item.articles}
                    <Newspaper aria-hidden className="size-3.5 text-gray-600" />
                  </span>
                ) : null}
              </span>
              <span className="ml-15 block h-1 rounded-pill bg-white/6">
                <span
                  className={cn(
                    'block h-full rounded-pill',
                    item.delta < 0 ? 'bg-avariya' : 'bg-norma',
                  )}
                  style={{ width: `${(Math.abs(item.delta) / max) * 100}%` }}
                />
              </span>
            </>
          );
          const className =
            'group flex w-full cursor-pointer flex-col gap-2 rounded-sm py-2 text-left focus-visible:outline-2 focus-visible:outline-orange';
          return (
            <li key={`${item.kind}-${item.refId}`}>
              {item.kind === 'event' ? (
                <button type="button" className={className} onClick={() => openEvent(item.refId)}>
                  {content}
                </button>
              ) : (
                <Link href={ROUTES.indicators} className={className}>
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
