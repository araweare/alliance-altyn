import { create } from 'zustand';

import type { Period } from '@/shared/api';

interface PeriodState {
  period: Period;
  setPeriod: (period: Period) => void;
}

/** Период, за который смотрим индекс и события. Общий для всех разделов. */
export const usePeriodStore = create<PeriodState>()((set) => ({
  period: '30d',
  setPeriod: (period) => set({ period }),
}));

export const useSelectedPeriod = () => usePeriodStore((state) => state.period);

/** «за 7 дней» */
export const PERIOD_LABELS: Record<Period, { short: string; long: string }> = {
  '7d': { short: '7 дней', long: 'за 7 дней' },
  '30d': { short: '30 дней', long: 'за 30 дней' },
};
