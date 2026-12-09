import { cn, formatScore } from '@/shared/lib';

/** Число со знаком в цветах влияния: минус — «Авария», плюс — «Норма», ноль — серый. */
export function ScoreDelta({
  value,
  digits = 1,
  className,
}: {
  value: number;
  digits?: number;
  className?: string;
}) {
  const rounded = Number(value.toFixed(digits));
  return (
    <span
      className={cn(
        'font-number tabular-nums',
        rounded < 0 ? 'text-avariya' : rounded > 0 ? 'text-norma' : 'text-gray-600',
        className,
      )}
    >
      {formatScore(rounded, { digits })}
    </span>
  );
}
