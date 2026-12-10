'use client';

import { useInView, useReducedMotion } from 'motion/react';
import dynamic from 'next/dynamic';
import { useMemo, useRef } from 'react';

import { plural, useMediaQuery, useWebGL } from '@/shared/lib';

import type { AdviceItem } from '../model/advice-item';

const AdviceScene = dynamic(() => import('./AdviceScene').then((module) => module.AdviceScene), {
  ssr: false,
});

/** Ширина текста слева поверх сцены, px */
const TEXT_WIDTH = 380;

/** Одна спокойная фраза: сколько решить сегодня, а если срочного нет — так и сказать. */
function summaryOf(items: AdviceItem[]) {
  const open = items.filter((i) => i.doneOrder === null);
  const urgent = open.filter((i) => i.advice.urgency !== 'week').length;
  if (!open.length) return 'Все советы сделаны';
  if (!urgent) return 'Сегодня срочных советов нет';
  return `На сегодня ${urgent} ${plural(urgent, ['совет', 'совета', 'советов'])}`;
}

interface AdviceSummaryProps {
  items: AdviceItem[];
  /** Какие советы оставил фильтр */
  shownIds: ReadonlySet<string>;
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}

/** Верх страницы: есть ли срочное и сцена, где каждый совет — слиток. Без WebGL остаётся текст. */
export function AdviceSummary({ items, shownIds, selectedId, onSelect }: AdviceSummaryProps) {
  const ref = useRef<HTMLElement>(null);
  const active = useInView(ref);
  const reduced = useReducedMotion();
  const webgl = useWebGL();
  const wide = useMediaQuery('(min-width: 1024px)');

  // Новый массив только при смене данных: иначе сцена пересчитывала бы места при каждой отрисовке
  const bars = useMemo(
    () =>
      items.map((i) => ({
        id: i.advice.id,
        title: i.advice.title,
        influence: i.influence,
        doneOrder: i.doneOrder,
        shown: shownIds.has(i.advice.id),
      })),
    [items, shownIds],
  );

  return (
    <section
      ref={ref}
      aria-label="Коротко о советах"
      className="relative -mx-(--page-x) -mt-(--page-top) overflow-hidden border-b border-white/10"
    >
      <div className="pointer-events-none relative z-1 flex flex-col justify-center gap-2 px-(--page-x) pt-6 lg:absolute lg:inset-y-0 lg:left-0 lg:w-[23.75rem] lg:pt-0 lg:pr-0">
        <h2 className="text-h3 text-balance text-white">{summaryOf(items)}</h2>
        {webgl ? (
          <p className="text-body-sm text-gray-500">
            Каждый слиток — совет. Чем он выше, тем сильнее события двигают индекс.
          </p>
        ) : null}
      </div>

      {webgl ? (
        <div aria-hidden className="h-40 lg:h-56">
          <AdviceScene
            bars={bars}
            selectedId={selectedId}
            onSelect={onSelect}
            inset={wide ? TEXT_WIDTH : 0}
            animated={!reduced}
            active={active}
          />
        </div>
      ) : (
        <div aria-hidden className="h-6 lg:h-32" />
      )}
    </section>
  );
}
