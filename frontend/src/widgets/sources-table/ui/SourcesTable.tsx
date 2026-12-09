'use client';

import { useQuery } from '@tanstack/react-query';

import {
  pipelineQueries,
  SOURCE_KIND_LABELS,
  SOURCE_STATUS_LABELS,
  type SourceStatus,
} from '@/entities/pipeline';
import { cn, formatAgo, formatNumber } from '@/shared/lib';
import { SectionTitle, Skeleton } from '@/shared/ui';

const STATUS_DOT: Record<SourceStatus, string> = {
  ok: 'bg-norma',
  delayed: 'bg-yellow',
  down: 'bg-avariya',
};

/** Каждый источник: что даёт, работает ли, когда забирали последний раз, сколько материалов. */
export function SourcesTable() {
  const { data } = useQuery(pipelineQueries.status());

  return (
    <section aria-labelledby="sources-title" className="flex flex-col gap-(--gutter)">
      <SectionTitle onDark>
        <span id="sources-title">Источники</span>
      </SectionTitle>
      {/* На телефоне таблица превращается в список */}
      <ul className="flex flex-col divide-y divide-white/8 md:hidden">
        {data
          ? data.sources.map((source) => (
              <li key={source.id} className="flex items-start justify-between gap-4 py-4">
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-body text-white">{source.name}</span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-gray-400">
                    <span className="flex items-center gap-1.5">
                      <span
                        aria-hidden
                        className={cn('size-1.5 rounded-pill', STATUS_DOT[source.status])}
                      />
                      {SOURCE_STATUS_LABELS[source.status]}
                    </span>
                    <span>{SOURCE_KIND_LABELS[source.kind]}</span>
                    <span>{formatAgo(source.lastFetchAt)}</span>
                  </span>
                </span>
                <span className="flex flex-none flex-col items-end">
                  <span className="font-number text-body text-white tabular-nums">
                    {formatNumber(source.itemsToday)}
                  </span>
                  <span className="text-caption text-gray-500">за сутки</span>
                </span>
              </li>
            ))
          : Array.from({ length: 5 }, (_, i) => (
              <li key={i} className="py-3">
                <Skeleton className="h-10 w-full" />
              </li>
            ))}
      </ul>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[640px] text-left text-body-sm">
          <thead className="text-caption text-gray-500">
            <tr className="border-b border-white/10">
              <th className="py-3 pr-6 font-normal">Источник</th>
              <th className="py-3 pr-6 font-normal">Что даёт</th>
              <th className="py-3 pr-6 font-normal">Состояние</th>
              <th className="py-3 pr-6 font-normal">Последний сбор</th>
              <th className="py-3 text-right font-normal">Материалов за сутки</th>
            </tr>
          </thead>
          <tbody>
            {data
              ? data.sources.map((source) => (
                  <tr key={source.id} className="border-b border-white/6 text-gray-300">
                    <td className="py-4 pr-6 text-white">{source.name}</td>
                    <td className="py-4 pr-6">{SOURCE_KIND_LABELS[source.kind]}</td>
                    <td className="py-4 pr-6">
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden
                          className={cn('size-1.5 rounded-pill', STATUS_DOT[source.status])}
                        />
                        {SOURCE_STATUS_LABELS[source.status]}
                      </span>
                    </td>
                    <td className="py-4 pr-6">{formatAgo(source.lastFetchAt)}</td>
                    <td className="py-4 text-right font-number tabular-nums">
                      {formatNumber(source.itemsToday)}
                    </td>
                  </tr>
                ))
              : Array.from({ length: 6 }, (_, i) => (
                  <tr key={i}>
                    <td colSpan={5} className="py-3">
                      <Skeleton className="h-6 w-full" />
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
