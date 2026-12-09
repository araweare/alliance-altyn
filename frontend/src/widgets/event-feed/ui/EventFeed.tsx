'use client';

import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useDeferredValue, useState } from 'react';

import { EventRow, eventQueries, RISK_CATEGORIES, type RiskCategory } from '@/entities/event';
import { useOpenEvent } from '@/features/open-event';
import { useSelectedDepartment } from '@/features/select-department';
import { PERIOD_LABELS, useSelectedPeriod } from '@/features/select-period';
import { cn, plural } from '@/shared/lib';
import { Button, Skeleton, Tabs } from '@/shared/ui';

type Sort = 'impact' | 'recent';

const SORTS = [
  { value: 'impact', label: 'Сильные сначала' },
  { value: 'recent', label: 'Новые сначала' },
] as const;

/** Лента: фильтр по категории риска, поиск, сортировка; события без влияния свёрнуты внизу. */
export function EventFeed() {
  const period = useSelectedPeriod();
  const department = useSelectedDepartment();
  const openEvent = useOpenEvent();
  const [category, setCategory] = useState<RiskCategory | undefined>();
  const [sort, setSort] = useState<Sort>('impact');
  const [search, setSearch] = useState('');
  const [showNeutral, setShowNeutral] = useState(false);
  const query = useDeferredValue(search.trim().toLowerCase());

  const { data } = useQuery(eventQueries.list({ period, department, category }));

  const found = (data ?? []).filter(
    (e) => !query || `${e.title} ${e.text} ${e.source.name}`.toLowerCase().includes(query),
  );
  const sorted =
    sort === 'recent'
      ? [...found].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      : found;
  const relevant = sorted.filter((e) => e.impact !== 0);
  const neutral = sorted.filter((e) => e.impact === 0);
  const strong = relevant.filter((e) => Math.abs(e.impact) >= 4).length;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative flex h-11 w-full max-w-sm items-center">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-4 size-4 text-gray-500"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по заголовку, тексту, источнику"
            aria-label="Поиск событий"
            className="h-full w-full rounded-md bg-white/6 pr-4 pl-11 text-body-sm text-white placeholder:text-gray-500 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-orange"
          />
        </label>
        <Tabs items={SORTS} value={sort} onChange={setSort} onDark label="Сортировка" />
      </div>

      <div role="group" aria-label="Категория риска" className="flex flex-wrap gap-2">
        {[{ id: undefined, label: 'Все категории' }, ...RISK_CATEGORIES].map((c) => {
          const active = c.id === category;
          return (
            <button
              key={c.label}
              type="button"
              aria-pressed={active}
              onClick={() => setCategory(c.id)}
              className={cn(
                'h-9 cursor-pointer rounded-pill border px-4 text-body-sm transition-colors duration-150',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange',
                active
                  ? 'border-yellow bg-yellow text-ink'
                  : 'border-white/15 text-gray-300 hover:border-white/40 hover:text-white',
              )}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      <p className="text-body-sm text-gray-500" aria-live="polite">
        {data
          ? `${PERIOD_LABELS[period].long.replace('за', 'За')}: ${relevant.length} ${plural(relevant.length, ['событие', 'события', 'событий'])} с влиянием, из них сильных ${strong}`
          : 'Загружаем события'}
      </p>

      <div className="-mx-3 flex flex-col divide-y divide-white/8">
        {data ? (
          relevant.length ? (
            relevant.map((event) => (
              <EventRow
                key={event.id}
                event={event}
                onOpen={openEvent}
                className={cn(
                  Math.abs(event.impact) >= 4 &&
                    (event.impact < 0
                      ? 'shadow-[inset_3px_0_0_var(--color-avariya)]'
                      : 'shadow-[inset_3px_0_0_var(--color-norma)]'),
                )}
              />
            ))
          ) : (
            <p className="px-3 py-6 text-body text-gray-400">
              Ничего не нашли. Попробуйте другую категорию или уберите поиск.
            </p>
          )
        ) : (
          Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="mx-3 my-4 h-16" />)
        )}
      </div>

      {neutral.length ? (
        <div className="flex flex-col gap-2">
          <Button
            variant="text"
            className="self-start text-gray-400"
            onClick={() => setShowNeutral((v) => !v)}
          >
            {showNeutral ? 'Скрыть' : 'Показать'} события без влияния ({neutral.length})
          </Button>
          {showNeutral ? (
            <div className="-mx-3 flex flex-col divide-y divide-white/8 opacity-70">
              {neutral.map((event) => (
                <EventRow key={event.id} event={event} onOpen={openEvent} compact />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
