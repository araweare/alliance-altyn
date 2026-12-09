'use client';

import { motion } from 'motion/react';
import { useEffect, useState } from 'react';

import { cn } from '@/shared/lib';
import { Cross } from '@/shared/ui';

/** Что система делает с новостью, по порядку */
export const ASSAY_STEPS = [
  'Читаем источник',
  'Ищем пять категорий риска',
  'Считаем влияние на компанию',
  'Определяем подразделения',
] as const;

/** На каком шаге разбор: шаги идут по времени, на последнем ждём ответ. */
export function useAssayStep(active: boolean, stepDuration: number) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(
      () => setStep((current) => Math.min(current + 1, ASSAY_STEPS.length - 1)),
      stepDuration,
    );
    return () => {
      clearInterval(timer);
      setStep(0);
    };
  }, [active, stepDuration]);
  return step;
}

/** Линейка шагов: плюс загорается, когда шаг начался, линия заполняется, пока он идёт. */
export function AssayProgress({ step, stepDuration }: { step: number; stepDuration: number }) {
  return (
    <ol className="grid gap-x-3 gap-y-2 md:grid-cols-4">
      {ASSAY_STEPS.map((label, i) => (
        <li
          key={label}
          aria-current={i === step ? 'step' : undefined}
          className={cn(
            'flex flex-col gap-1 transition-colors duration-450 max-md:flex-row max-md:items-center max-md:gap-2',
            i <= step ? 'text-white' : 'text-gray-500',
          )}
        >
          <span className="flex items-center gap-2 max-md:flex-none">
            <Cross size="sm" pad="transparent" color={i <= step ? 'orange' : 'gray'} />
            <span className="relative h-px flex-1 overflow-hidden bg-white/15 max-md:hidden">
              <motion.span
                className="absolute inset-0 origin-left bg-orange"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: i <= step ? 1 : 0 }}
                transition={{ duration: stepDuration / 1000, ease: 'linear' }}
              />
            </span>
          </span>
          <span className="text-body-sm md:pl-1">{label}</span>
        </li>
      ))}
    </ol>
  );
}
