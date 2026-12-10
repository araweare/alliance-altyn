'use client';

import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';

import { DEPARTMENTS_BY_ID } from '@/entities/department';
import { EventDetails, eventQueries } from '@/entities/event';
import { indexQueries, ScoreDelta } from '@/entities/impact-index';
import { RECOMMENDATION_KINDS, recommendationQueries } from '@/entities/recommendation';
import { useOpenEventStore } from '@/features/open-event';
import { useSelectedDepartment } from '@/features/select-department';
import { useSelectedPeriod } from '@/features/select-period';
import { BRAND_MOTION } from '@/shared/config';
import { Skeleton } from '@/shared/ui';

/** Боковая панель с карточкой события. Открывается из любого раздела. */
export function EventDrawer() {
  const eventId = useOpenEventStore((state) => state.eventId);
  const close = useOpenEventStore((state) => state.closeEvent);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!eventId) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [eventId, close]);

  const transition = { duration: reduceMotion ? 0 : BRAND_MOTION.medium, ease: BRAND_MOTION.ease };

  return (
    <AnimatePresence>
      {eventId ? (
        <div className="fixed inset-0 z-50" key="drawer">
          <motion.div
            className="absolute inset-0 bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transition}
            onClick={close}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Карточка события"
            className="absolute inset-y-0 right-0 flex w-full max-w-[640px] flex-col border-l border-white/10 bg-ink"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={transition}
          >
            <DrawerBody eventId={eventId} onClose={close} />
          </motion.aside>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

function DrawerBody({ eventId, onClose }: { eventId: string; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const period = useSelectedPeriod();
  const department = useSelectedDepartment();
  const { data: event } = useQuery(eventQueries.detail(eventId));
  const { data: advice } = useQuery(recommendationQueries.list());
  const { data: index } = useQuery(indexQueries.snapshot({ period, department }));

  useEffect(() => closeRef.current?.focus(), []);

  const related = advice?.filter((r) => r.eventIds.includes(eventId)) ?? [];
  const contribution = index?.contributions.find((c) => c.kind === 'event' && c.refId === eventId);

  return (
    <>
      <div className="flex h-16 flex-none items-center justify-between border-b border-white/10 px-5 sm:px-8">
        <span className="text-body-sm text-gray-500">Событие</span>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="flex size-10 cursor-pointer items-center justify-center rounded-md text-gray-400 hover:bg-white/8 hover:text-white focus-visible:outline-2 focus-visible:outline-orange"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-6 sm:px-8 sm:py-8">
        {event ? (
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
        ) : (
          <div className="flex flex-col gap-4">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}
      </div>
    </>
  );
}
