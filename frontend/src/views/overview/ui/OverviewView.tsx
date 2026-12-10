import { CriticalEvents } from '@/widgets/critical-events';
import { DepartmentIndexes } from '@/widgets/department-index';
import { GoldIngot } from '@/widgets/gold-ingot';
import { IndexChart } from '@/widgets/index-chart';
import { IndexDrivers } from '@/widgets/index-drivers';
import { IndexHero } from '@/widgets/index-hero';
import { IndicatorsSummary } from '@/widgets/indicators-summary';
import { TodayAdvice } from '@/widgets/today-advice';
import { CrossCell, CrossGrid } from '@/shared/ui';

/**
 * Обзор: за минуту ответить на вопросы руководителя —
 * какая обстановка, что делать сегодня, почему индекс такой, кого это касается и что случилось.
 */
export function OverviewView() {
  return (
    <CrossGrid tone="dark" minHeight="22rem">
      <CrossCell span={4} className="@container">
        {/* Слиток справа, если ячейке хватает ширины, иначе под цифрой */}
        <div className="grid h-full gap-6 @xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <IndexHero />
          <div className="relative min-h-60 @xl:min-h-80">
            <div className="absolute inset-0">
              <GoldIngot />
            </div>
          </div>
        </div>
      </CrossCell>
      <CrossCell span={2}>
        <TodayAdvice />
      </CrossCell>
      <CrossCell span={4}>
        <IndexChart />
      </CrossCell>
      <CrossCell span={2}>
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
