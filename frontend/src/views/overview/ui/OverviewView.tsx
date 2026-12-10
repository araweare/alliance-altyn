import { CriticalEvents } from '@/widgets/critical-events';
import { DepartmentIndexes } from '@/widgets/department-index';
import { IndexChart } from '@/widgets/index-chart';
import { IndexDrivers } from '@/widgets/index-drivers';
import { IndexHero } from '@/widgets/index-hero';
import { IndicatorsSummary } from '@/widgets/indicators-summary';
import { TodayAdvice } from '@/widgets/today-advice';
import { CrossCell, CrossGrid } from '@/shared/ui';

/**
 * Обзор. Сначала только индекс: цифра и график.
 * Ниже ответы на вопросы руководителя: что делать, почему индекс такой, кого это касается, что случилось.
 */
export function OverviewView() {
  return (
    <CrossGrid tone="dark" minHeight="22rem">
      <CrossCell span={6}>
        <IndexChart lead={<IndexHero />} />
      </CrossCell>
      <CrossCell span={3}>
        <TodayAdvice />
      </CrossCell>
      <CrossCell span={3}>
        <IndexDrivers />
      </CrossCell>
      <CrossCell span={6}>
        <DepartmentIndexes />
      </CrossCell>
      <CrossCell span={4}>
        <CriticalEvents />
      </CrossCell>
      <CrossCell span={2}>
        <IndicatorsSummary />
      </CrossCell>
    </CrossGrid>
  );
}
