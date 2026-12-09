import { cn } from '@/shared/lib';

const TICKS = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];

/** Шкала −5…+5: заливка от нуля до значения, минус — «Авария», плюс — «Норма». */
export function IndexScale({ value, className }: { value: number; className?: string }) {
  const clamped = Math.max(-5, Math.min(5, value));
  const position = ((clamped + 5) / 10) * 100;
  const fillStart = Math.min(50, position);
  const fillWidth = Math.abs(position - 50);

  return (
    <div className={cn('w-full', className)}>
      <div className="relative h-2 rounded-pill bg-white/10">
        <span
          className={cn(
            'absolute inset-y-0 rounded-pill transition-[left,width] duration-450',
            clamped < 0 ? 'bg-avariya' : 'bg-norma',
          )}
          style={{ left: `${fillStart}%`, width: `${fillWidth}%` }}
        />
        <span className="absolute top-1/2 left-1/2 h-4 w-px -translate-1/2 bg-gray-500" />
        <span
          className="absolute top-1/2 size-4 -translate-1/2 rounded-pill border-2 border-ink bg-white transition-[left] duration-450"
          style={{ left: `${position}%` }}
        />
      </div>
      <div className="mt-3 flex justify-between font-number text-caption text-gray-600">
        {TICKS.map((tick) => (
          <span key={tick} className={cn('w-4 text-center', tick === 0 && 'text-gray-400')}>
            {tick > 0 ? `+${tick}` : tick < 0 ? `−${-tick}` : '0'}
          </span>
        ))}
      </div>
    </div>
  );
}
