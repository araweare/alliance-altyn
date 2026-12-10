'use client';

import { X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';

import { EventCard, useOpenEventStore } from '@/features/open-event';
import { useSelectedDepartment } from '@/features/select-department';
import { useSelectedPeriod } from '@/features/select-period';
import { BRAND_MOTION } from '@/shared/config';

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

  useEffect(() => closeRef.current?.focus(), []);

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
        <EventCard eventId={eventId} period={period} department={department} />
      </div>
    </>
  );
}
