'use client';

import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';

import { eventQueries, RISK_CATEGORIES, type NewsEvent, type RiskCategory } from '@/entities/event';
import { useOpenEvent } from '@/features/open-event';
import { useSelectedDepartment } from '@/features/select-department';
import { PERIOD_LABELS, useSelectedPeriod } from '@/features/select-period';
import { BRAND_MOTION } from '@/shared/config';
import { cn, formatDay, plural, useMediaQuery } from '@/shared/lib';
import { Skeleton, Tabs } from '@/shared/ui';

import { EventCore } from './EventCore';
import { FeedRow } from './FeedRow';

const CATEGORY_TABS = [
  { value: 'all', label: 'Все' },
  ...RISK_CATEGORIES.map((c) => ({ value: c.id, label: c.label })),
] as const;

/** Насколько сильным должно быть событие, чтобы попасть в «Только важные» */
const IMPORTANT = 2;
const NO_EVENTS: NewsEvent[] = [];

/** Итог периода одним предложением. */
function summaryOf(events: NewsEvent[], period: string) {
  const risks = events.filter((e) => e.impact < 0).length;
  const chances = events.length - risks;
  const strong = events.filter((e) => Math.abs(e.impact) >= 4).length;
  if (!events.length) return `${period} новостей, важных для компании, не было.`;
  const parts = [
    risks ? `${risks} ${plural(risks, ['риск', 'риска', 'рисков'])}` : '',
    chances ? `${chances} ${plural(chances, ['возможность', 'возможности', 'возможностей'])}` : '',
  ].filter(Boolean);
  const tail = strong
    ? `${strong} ${plural(strong, ['требует', 'требуют', 'требуют'])} реакции руководства.`
    : 'Срочной реакции ничего не требует.';
  return `${period} в новостях ${parts.join(' и ')}. ${tail}`;
}

/**
 * Журнал событий по дням, новые сверху. Рядом керн: глубина — время, жила — событие.
 * При прокрутке керн едет вместе со списком, и светится жила того события, которое читают.
 */
export function EventFeed() {
  const period = useSelectedPeriod();
  const department = useSelectedDepartment();
  const openEvent = useOpenEvent();
  const reduced = useReducedMotion();
  const wide = useMediaQuery('(min-width: 1280px)');
  const [category, setCategory] = useState<RiskCategory | undefined>();
  const [important, setImportant] = useState(false);
  const [search, setSearch] = useState('');
  const [showNeutral, setShowNeutral] = useState(false);
  const query = useDeferredValue(search.trim().toLowerCase());
  const listRef = useRef<HTMLDivElement>(null);
  const depthRef = useRef(0);
  const hoveredRef = useRef<string | null>(null);

  const { data } = useQuery(eventQueries.list({ period, department }));

  const found = useMemo(
    () =>
      (data ?? NO_EVENTS)
        .filter(
          (e) =>
            (!category || e.risks[category] > 0) &&
            (!important || Math.abs(e.impact) >= IMPORTANT) &&
            (!query || `${e.title} ${e.text} ${e.source.name}`.toLowerCase().includes(query)),
        )
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    [data, category, important, query],
  );
  const relevant = useMemo(() => found.filter((e) => e.impact !== 0), [found]);
  const neutral = found.filter((e) => e.impact === 0);
  const veins = useMemo(
    () =>
      relevant.map((e) => ({
        id: e.id,
        title: e.title,
        impact: e.impact,
        day: formatDay(e.publishedAt),
      })),
    [relevant],
  );
  const days = useMemo(() => {
    const map = new Map<string, NewsEvent[]>();
    for (const event of relevant) {
      const day = formatDay(event.publishedAt);
      map.set(day, [...(map.get(day) ?? []), event]);
    }
    return [...map];
  }, [relevant]);

  // Какая запись сейчас посередине экрана. В ref, чтобы прокрутка не перерисовывала список
  useEffect(() => {
    const measure = () => {
      const rows = listRef.current?.querySelectorAll('[data-event]');
      if (!rows?.length) return;
      const line = window.innerHeight * 0.5;
      let depth = rows.length - 1;
      for (let i = 0; i < rows.length; i += 1) {
        const { top, bottom } = rows[i]!.getBoundingClientRect();
        if (bottom < line) continue;
        depth = i + Math.min(0.5, Math.max(-0.5, (line - (top + bottom) / 2) / (bottom - top)));
        break;
      }
      depthRef.current = Math.max(0, Math.min(rows.length - 1, depth));
    };
    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [relevant]);

  if (!data) {
    return (
      <div className="flex max-w-3xl flex-col gap-8">
        <Skeleton className="h-16" />
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }

  const core = (
    <EventCore
      veins={veins}
      depthRef={depthRef}
      hoveredRef={hoveredRef}
      onOpen={openEvent}
      lying={!wide}
    />
  );

  return (
    <div className="grid gap-x-16 xl:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="flex min-w-0 flex-col gap-8">
        <p className="max-w-2xl text-h3 text-balance text-white">
          {summaryOf(
            data.filter((e) => e.impact !== 0),
            PERIOD_LABELS[period].long.replace('за', 'За'),
          )}
        </p>
        {wide ? null : <div className="-mx-(--page-x) h-28">{core}</div>}

        <div className="flex flex-col gap-3">
          <Tabs
            variant="underline"
            onDark
            label="Категория риска"
            items={CATEGORY_TABS}
            value={category ?? 'all'}
            onChange={(value) => setCategory(value === 'all' ? undefined : value)}
            className="self-start border-transparent"
          />
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-b border-white/10 pb-4">
            <label className="flex h-10 min-w-0 flex-1 items-center gap-3">
              <Search aria-hidden className="size-4 flex-none text-gray-500" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Найти в новостях"
                aria-label="Поиск событий"
                className="h-full w-full rounded-xs bg-transparent text-body text-white placeholder:text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
              />
            </label>
            <button
              type="button"
              role="switch"
              aria-checked={important}
              onClick={() => setImportant((v) => !v)}
              className="flex h-10 cursor-pointer items-center gap-3 rounded-xs text-body-sm text-gray-300 transition-colors duration-150 hover:text-white focus-visible:outline-2 focus-visible:outline-orange"
            >
              Только важные
              <span
                aria-hidden
                className={cn(
                  'flex h-5 w-9 items-center rounded-pill p-0.5 transition-colors duration-150',
                  important ? 'justify-end bg-yellow' : 'justify-start bg-white/15',
                )}
              >
                <motion.span
                  layout={!reduced}
                  transition={{ duration: BRAND_MOTION.fast, ease: BRAND_MOTION.ease }}
                  className={cn('size-4 rounded-pill', important ? 'bg-ink' : 'bg-gray-300')}
                />
              </span>
            </button>
          </div>
        </div>

        <p className="sr-only" aria-live="polite">
          Найдено событий: {relevant.length}
        </p>

        <div
          ref={listRef}
          className="flex flex-col gap-10"
          onPointerOver={(e) => {
            const row = (e.target as Element).closest<HTMLElement>('[data-event]');
            hoveredRef.current = row?.dataset.event ?? null;
          }}
          onPointerLeave={() => {
            hoveredRef.current = null;
          }}
        >
          {days.length ? (
            days.map(([day, events]) => (
              <section key={day} aria-label={day}>
                <h2 className="sticky top-14 z-2 -mx-4 bg-ink px-4 py-2 text-body-sm text-orange lg:top-20">
                  {day}
                </h2>
                {events.map((event) => (
                  <motion.div
                    key={event.id}
                    data-event={event.id}
                    initial={reduced ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: BRAND_MOTION.medium, ease: BRAND_MOTION.ease }}
                  >
                    <FeedRow event={event} onOpen={openEvent} />
                  </motion.div>
                ))}
              </section>
            ))
          ) : (
            <p className="py-6 text-body text-gray-400">
              Ничего не нашли. Попробуйте другую категорию или уберите поиск.
            </p>
          )}
        </div>

        {neutral.length ? (
          <section>
            <button
              type="button"
              aria-expanded={showNeutral}
              onClick={() => setShowNeutral((v) => !v)}
              className="cursor-pointer rounded-xs py-2 text-body-sm text-gray-500 hover:text-white focus-visible:outline-2 focus-visible:outline-orange"
            >
              {showNeutral ? 'Скрыть' : 'Показать'} {neutral.length}{' '}
              {plural(neutral.length, ['новость', 'новости', 'новостей'])} без влияния на компанию
            </button>
            {showNeutral
              ? neutral.map((event) => <FeedRow key={event.id} event={event} onOpen={openEvent} />)
              : null}
          </section>
        ) : null}
      </div>

      {wide ? (
        <div className="sticky top-20 -mt-(--page-top) -mr-6 flex h-[calc(100dvh-5rem)] flex-col">
          <div className="min-h-0 flex-1">{core}</div>
          <p className="pt-3 pb-6 text-caption text-balance text-gray-500">
            Керн новостей: чем глубже, тем раньше. Красные жилы — риски, бирюзовые — возможности.
          </p>
        </div>
      ) : null}
    </div>
  );
}
