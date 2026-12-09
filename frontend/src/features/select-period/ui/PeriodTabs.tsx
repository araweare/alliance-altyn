'use client';

import type { Period } from '@/shared/api';
import { Tabs, type TabItem } from '@/shared/ui';

import { PERIOD_LABELS, usePeriodStore } from '../model/period-store';

const PERIODS: TabItem<Period>[] = (Object.keys(PERIOD_LABELS) as Period[]).map((value) => ({
  value,
  label: PERIOD_LABELS[value].short,
}));

export function PeriodTabs({ className }: { className?: string }) {
  const period = usePeriodStore((state) => state.period);
  const setPeriod = usePeriodStore((state) => state.setPeriod);
  return (
    <Tabs
      items={PERIODS}
      value={period}
      onChange={setPeriod}
      onDark
      label="Период"
      className={className}
    />
  );
}
