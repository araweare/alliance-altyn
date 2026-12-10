'use client';

import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useMemo, useState, useSyncExternalStore } from 'react';

import { DEPARTMENTS_BY_ID } from '@/entities/department';
import { eventQueries } from '@/entities/event';
import { indexQueries } from '@/entities/impact-index';
import {
  RECOMMENDATION_KINDS,
  recommendationQueries,
  type RecommendationKind,
} from '@/entities/recommendation';
import { useCompletedAdvice, useToggleAdvice } from '@/features/complete-advice';
import { useSelectedDepartment } from '@/features/select-department';
import { BRAND_MOTION } from '@/shared/config';
import { cn, useMediaQuery } from '@/shared/lib';
import { Skeleton, Tabs } from '@/shared/ui';

import { buildAdviceItems, DEADLINE, type AdviceItem } from '../model/advice-item';
import { AdviceDetails } from './AdviceDetails';
import { AdviceSummary } from './AdviceSummary';

const KINDS = Object.keys(RECOMMENDATION_KINDS) as RecommendationKind[];

function subscribeToHash(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/** С обзора приходят по ссылке на конкретный совет: /advice#r251 */
const useHash = () =>
  useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash.slice(1),
    () => '',
  );

/**
 * Список советов и открытый совет рядом; на телефоне совет раскрывается прямо в списке.
 * Сделанное уходит вниз списка и в штабель в сцене, отметки хранятся в браузере.
 */
export function AdviceBoard() {
  const department = useSelectedDepartment();
  const completed = useCompletedAdvice();
  const toggle = useToggleAdvice();
  const reduced = useReducedMotion();
  const wide = useMediaQuery('(min-width: 1024px)');
  const hash = useHash();
  const [kind, setKind] = useState<RecommendationKind | undefined>();
  /** undefined — ещё не выбирали, null — закрыли все (на телефоне) */
  const [picked, setPicked] = useState<string | null | undefined>();

  const { data } = useQuery(recommendationQueries.list({ department }));
  const { data: events } = useQuery(eventQueries.list({ period: '30d' }));
  const { data: index } = useQuery(indexQueries.snapshot({ period: '7d', department }));

  const items = useMemo(
    () => buildAdviceItems(data ?? [], events, index?.contributions, completed),
    [data, events, index, completed],
  );
  const kinds = KINDS.filter((k) => items.some((i) => i.advice.kind === k));
  const activeKind = kind && kinds.includes(kind) ? kind : undefined;
  const shownIds = useMemo(
    () =>
      new Set(
        items.filter((i) => !activeKind || i.advice.kind === activeKind).map((i) => i.advice.id),
      ),
    [items, activeKind],
  );

  if (!data) {
    return (
      <div className="flex flex-col gap-10">
        <Skeleton className="h-72" />
        <div className="grid gap-10 lg:grid-cols-2">
          <Skeleton className="h-96" />
          <Skeleton className="h-96 max-lg:hidden" />
        </div>
      </div>
    );
  }

  if (!items.length) {
    return (
      <p className="max-w-xl text-subtitle text-gray-400">
        Для выбранного подразделения сейчас нет советов. Выберите «Вся компания», чтобы увидеть все.
      </p>
    );
  }

  const shown = items.filter((i) => shownIds.has(i.advice.id));
  // Сначала в работе, потом сделанные
  const ordered = [
    ...shown.filter((i) => i.doneOrder === null),
    ...shown.filter((i) => i.doneOrder !== null),
  ];
  const byId = (id: string | null | undefined) => ordered.find((i) => i.advice.id === id);
  const current = picked === null && !wide ? undefined : (byId(picked) ?? byId(hash) ?? ordered[0]);
  const currentId = current?.advice.id;

  const transition = { duration: reduced ? 0 : BRAND_MOTION.medium, ease: BRAND_MOTION.ease };
  const select = (id: string) => setPicked(!wide && id === currentId ? null : id);
  /** Отметили открытый совет: на компьютере открываем следующий, на телефоне сворачиваем. */
  const complete = (item: AdviceItem) => {
    const { id } = item.advice;
    if (item.doneOrder === null && id === currentId) {
      const open = ordered.filter((i) => i.doneOrder === null);
      const at = open.indexOf(item);
      setPicked(wide ? ((open[at + 1] ?? open[at - 1])?.advice.id ?? id) : null);
    } else setPicked(currentId ?? null);
    toggle(id);
  };
  const selectInScene = (id: string) => {
    setPicked(id);
    if (wide) return;
    // Ждём, пока раскроется выбранный совет и свернётся прежний
    setTimeout(
      () =>
        document
          .getElementById(id)
          ?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }),
      reduced ? 0 : 300,
    );
  };

  return (
    <div className="flex flex-col gap-8">
      <AdviceSummary
        items={items}
        shownIds={shownIds}
        selectedId={currentId}
        onSelect={selectInScene}
      />

      {kinds.length > 1 ? (
        <Tabs
          variant="underline"
          onDark
          label="Что нужно сделать"
          items={[
            { value: 'all', label: 'Все' },
            ...kinds.map((k) => ({ value: k, label: RECOMMENDATION_KINDS[k].label })),
          ]}
          value={activeKind ?? 'all'}
          onChange={(value) => setKind(value === 'all' ? undefined : value)}
          className="self-start border-transparent"
        />
      ) : null}

      <div className="grid items-start gap-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <ul className="flex flex-col">
          {ordered.map((item) => {
            const { advice: r } = item;
            const done = item.doneOrder !== null;
            const selected = r.id === currentId;
            return (
              <motion.li
                key={r.id}
                id={wide ? undefined : r.id}
                layout={reduced ? false : 'position'}
                transition={transition}
                className="relative scroll-mt-16"
              >
                {selected ? (
                  <motion.span
                    aria-hidden
                    layoutId="advice-current"
                    transition={transition}
                    className="absolute inset-y-3 left-0 w-0.5 rounded-pill bg-yellow max-lg:hidden"
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => select(r.id)}
                  aria-expanded={wide ? undefined : selected}
                  aria-current={wide && selected ? 'true' : undefined}
                  className={cn(
                    'flex w-full cursor-pointer flex-col gap-1 rounded-sm py-3 text-left transition-colors duration-150 lg:pl-5',
                    'hover:text-white focus-visible:outline-2 focus-visible:outline-orange',
                    selected ? 'text-white' : done ? 'text-gray-500' : 'text-gray-300',
                  )}
                >
                  <span className="text-body">{r.title}</span>
                  <span className="text-caption text-gray-500">
                    {done ? (
                      'Сделано'
                    ) : (
                      <>
                        {r.departments[0] ? DEPARTMENTS_BY_ID[r.departments[0]].short : null}
                        {r.urgency === 'week' ? null : (
                          <span className="text-orange">, {DEADLINE[r.urgency]}</span>
                        )}
                      </>
                    )}
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {!wide && selected ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={transition}
                      className="overflow-hidden"
                    >
                      <div className="pt-2 pb-10">
                        <AdviceDetails item={item} onToggle={() => complete(item)} />
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </ul>

        {wide && current ? (
          <div className="sticky top-32">
            <AnimatePresence mode="wait" initial={false}>
              <motion.article
                key={current.advice.id}
                aria-label={current.advice.title}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ ...transition, duration: reduced ? 0 : BRAND_MOTION.fast }}
                className="flex max-w-2xl flex-col gap-5"
              >
                <h2 className="text-h2 text-balance text-white">{current.advice.title}</h2>
                <AdviceDetails item={current} onToggle={() => complete(current)} />
              </motion.article>
            </AnimatePresence>
          </div>
        ) : null}
      </div>

      <p className="max-w-2xl text-caption text-gray-500">
        Советы система составляет сама: для каждой темы новостей есть правило, что делать на руднике
        и кто за это отвечает. Перед решением откройте новости, на которых основан совет. Отметки
        «сделано» хранятся только в этом браузере.
      </p>
    </div>
  );
}
