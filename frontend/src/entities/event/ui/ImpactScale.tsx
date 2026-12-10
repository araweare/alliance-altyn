import type { ImpactScore } from '@/shared/api';
import { cn, formatScore } from '@/shared/lib';

import { impactLabel } from '../lib/impact-label';

/** Отрезок от нуля: влево риск, вправо возможность. */
function Track({ value, className }: { value: ImpactScore; className?: string }) {
  return (
    <span aria-hidden className={cn('relative block rounded-pill bg-white/12', className)}>
      <span className="absolute top-1/2 left-1/2 h-[calc(100%+6px)] w-px -translate-1/2 bg-gray-500" />
      <span
        className={cn(
          'absolute inset-y-0 rounded-pill transition-[width] duration-450 ease-standard',
          value < 0 ? 'right-1/2 bg-avariya' : 'left-1/2 bg-norma',
        )}
        style={{ width: `${Math.abs(value) * 10}%` }}
      />
    </span>
  );
}

/** Влияние одной строкой: маленькая шкала и слова. Точное число — в подсказке. */
export function ImpactMark({ value, className }: { value: ImpactScore; className?: string }) {
  return (
    <span
      title={`Влияние ${formatScore(value, { digits: 0 })} по шкале от −5 до +5`}
      className={cn('inline-flex items-center gap-2.5', className)}
    >
      <Track value={value} className="h-1 w-14" />
      {impactLabel(value)}
    </span>
  );
}

/** Влияние крупно: слова, число и вся шкала от −5 до +5. */
export function ImpactScale({ value }: { value: ImpactScore }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-h4 text-white">{impactLabel(value)}</p>
      <div className="flex flex-col gap-2">
        <Track value={value} className="h-1.5 w-full" />
        <div className="relative h-4 font-number text-caption text-gray-500 tabular-nums">
          <span className="absolute left-0">−5</span>
          <span className="absolute right-0">+5</span>
          {value ? (
            <span
              className="absolute -translate-x-1/2 text-white"
              style={{ left: `clamp(1.75rem, ${50 + value * 10}%, calc(100% - 1.75rem))` }}
            >
              {Math.abs(value) === 5 ? '' : formatScore(value, { digits: 0 })}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
