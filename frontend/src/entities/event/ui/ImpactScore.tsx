import type { ImpactScore as Score } from '@/shared/api';
import { cn, formatScore } from '@/shared/lib';

/** Оценка влияния −5…+5 в квадрате: минус — «Авария», плюс — «Норма», сильное — заливкой. */
export function ImpactScore({
  value,
  size = 'md',
  className,
}: {
  value: Score;
  size?: 'md' | 'lg';
  className?: string;
}) {
  const strong = Math.abs(value) >= 4;
  return (
    <span
      title={`Влияние ${formatScore(value, { digits: 0 })} из ±5`}
      className={cn(
        'inline-flex flex-none items-center justify-center rounded-md font-number tabular-nums',
        size === 'md' ? 'size-12 text-h4' : 'size-20 text-number-2',
        value < 0 && (strong ? 'bg-avariya text-white' : 'bg-avariya/15 text-avariya'),
        value > 0 && (strong ? 'bg-norma text-white' : 'bg-norma/15 text-norma'),
        value === 0 && 'bg-white/6 text-gray-500',
        className,
      )}
    >
      {formatScore(value, { digits: 0 })}
    </span>
  );
}
