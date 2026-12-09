import type { RiskCategory, RiskLevel } from '@/shared/api';
import { cn } from '@/shared/lib';

import { RISK_CATEGORIES, RISK_LEVEL_HINTS } from '../model/risk-categories';

/** Пять категорий риска, у каждой шкала 0–5. От 4 — «нужна реакция», подсвечиваем оранжевым. */
export function RiskBars({
  risks,
  className,
}: {
  risks: Record<RiskCategory, RiskLevel>;
  className?: string;
}) {
  return (
    <dl className={cn('flex flex-col gap-3', className)}>
      {RISK_CATEGORIES.map((category) => {
        const level = risks[category.id];
        return (
          <div
            key={category.id}
            className="grid grid-cols-[9.5rem_1fr_1.5rem] items-center gap-4"
            title={RISK_LEVEL_HINTS[level]}
          >
            <dt className={cn('text-body-sm', level ? 'text-gray-300' : 'text-gray-600')}>
              {category.label}
            </dt>
            <dd className="flex gap-1" aria-label={`${level} из 5`}>
              {[1, 2, 3, 4, 5].map((step) => (
                <span
                  key={step}
                  className={cn(
                    'h-2 flex-1 rounded-xs',
                    step > level ? 'bg-white/8' : level >= 4 ? 'bg-orange' : 'bg-yellow',
                  )}
                />
              ))}
            </dd>
            <dd
              className={cn(
                'text-right font-number text-body-sm tabular-nums',
                level ? 'text-white' : 'text-gray-600',
              )}
            >
              {level}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
