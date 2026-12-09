import type { ExternalIndicator } from '@/shared/api';
import { BRAND_COLORS } from '@/shared/config';
import { cn } from '@/shared/lib';
import { Sparkline } from '@/shared/ui';

import { formatIndicatorChange, formatIndicatorValue, indicatorTone } from '../lib/change';

/** Показатель в две строки: название, затем значение, форма изменения и само изменение. */
export function IndicatorRow({
  indicator,
  className,
}: {
  indicator: ExternalIndicator;
  className?: string;
}) {
  const tone = indicatorTone(indicator);
  return (
    <div className={cn('flex flex-col gap-1.5 py-3', className)}>
      <span className="text-body-sm text-gray-400">{indicator.name}</span>
      <span className="flex items-center gap-3">
        <span className="flex-none font-number text-body text-white tabular-nums">
          {formatIndicatorValue(indicator)}{' '}
          <span className="font-sans text-caption text-gray-500">{indicator.unit}</span>
        </span>
        <Sparkline
          values={indicator.history.map((p) => p.value)}
          color={BRAND_COLORS[tone]}
          width={96}
          height={22}
          fluid
          className="min-w-8 flex-1"
        />
        <span
          className={cn(
            'flex-none text-right font-number text-body-sm tabular-nums',
            tone === 'avariya' ? 'text-avariya' : tone === 'norma' ? 'text-norma' : 'text-gray-500',
          )}
          title="Изменение к прошлому значению"
        >
          {formatIndicatorChange(indicator)}
        </span>
      </span>
    </div>
  );
}
