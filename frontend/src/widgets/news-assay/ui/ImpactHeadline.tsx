'use client';

import { animate } from 'motion/react';
import { useEffect, useRef } from 'react';

import { TONE_LABELS } from '@/entities/event';
import type { NewsEvent } from '@/shared/api';
import { BRAND_MOTION } from '@/shared/config';
import { cn, formatScore } from '@/shared/lib';

const format = (value: number) => formatScore(value, { digits: 0 });

/** Крупная оценка рядом со слитком: счёт идёт, пока слиток застывает. */
export function ImpactHeadline({ event, animated }: { event: NewsEvent; animated: boolean }) {
  const number = useRef<HTMLSpanElement>(null);
  const { impact } = event;

  useEffect(() => {
    const node = number.current;
    if (!node || !animated) return;
    node.textContent = format(0);
    const controls = animate(0, impact, {
      delay: 1.1,
      duration: 1.2,
      ease: BRAND_MOTION.ease,
      onUpdate: (value) => {
        node.textContent = format(Math.round(value));
      },
    });
    return () => controls.stop();
  }, [impact, animated]);

  return (
    <div className="flex flex-col gap-4">
      <p
        className={cn(
          'font-number text-index tabular-nums',
          impact < 0 ? 'text-avariya' : impact > 0 ? 'text-norma' : 'text-gray-400',
        )}
      >
        <span className="sr-only">Влияние на компанию {format(impact)} из ±5</span>
        <span ref={number} aria-hidden>
          {format(impact)}
        </span>
      </p>
      <p aria-hidden className="max-w-48 text-subtitle text-white">
        Влияние на компанию
        <span className="mt-1 block text-body-sm text-gray-400">
          Шкала от −5 до +5. Тональность {TONE_LABELS[event.tone].toLowerCase()}
        </span>
      </p>
    </div>
  );
}
