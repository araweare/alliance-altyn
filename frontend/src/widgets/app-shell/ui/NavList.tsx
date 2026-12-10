'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { eventQueries } from '@/entities/event';
import { recommendationQueries } from '@/entities/recommendation';
import { useCompletedAdvice } from '@/features/complete-advice';
import { useSelectedDepartment } from '@/features/select-department';
import { useSelectedPeriod } from '@/features/select-period';
import { cn } from '@/shared/lib';

import { findNavItem, NAVIGATION, type NavCounter } from '../config/navigation';

const COUNTER_TITLE: Record<NavCounter, string> = {
  'critical-events': 'Событий с сильным влиянием',
  'urgent-advice': 'Советов на сегодня',
};

function useCounters(): Record<NavCounter, number | undefined> {
  const period = useSelectedPeriod();
  const department = useSelectedDepartment();
  const completed = useCompletedAdvice();
  const events = useQuery(eventQueries.list({ period, department }));
  const advice = useQuery(recommendationQueries.list({ department }));
  return {
    'critical-events': events.data?.filter((e) => Math.abs(e.impact) >= 4).length,
    'urgent-advice': advice.data?.filter((r) => r.urgency !== 'week' && !completed.includes(r.id))
      .length,
  };
}

/** Разделы сайта: главные сверху, вспомогательные внизу. Счётчик — что требует внимания. Общий для меню слева и мобильного меню. */
export function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = findNavItem(pathname);
  const counters = useCounters();

  return (
    <nav aria-label="Разделы" className="flex min-h-full flex-col gap-1">
      {NAVIGATION.map((item, i) => {
        const selected = item === active;
        const count = item.counter ? counters[item.counter] : undefined;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={selected ? 'page' : undefined}
            className={cn(
              'group relative flex h-12 items-center gap-3 rounded-md px-3 text-body transition-colors duration-150 lg:h-11 lg:text-body-sm',
              'flex-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange',
              // Первый вспомогательный раздел уводит свою группу вниз меню
              item.secondary && !NAVIGATION[i - 1]?.secondary && 'mt-auto',
              selected
                ? 'bg-white/8 text-white'
                : 'text-gray-400 hover:bg-white/5 hover:text-white',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'absolute top-2.5 bottom-2.5 left-0 w-0.5 rounded-pill bg-yellow transition-opacity duration-150',
                selected ? 'opacity-100' : 'opacity-0',
              )}
            />
            <Icon
              aria-hidden
              className={cn('size-4.5 flex-none', selected ? 'text-yellow' : 'text-gray-500')}
            />
            <span className="flex-1">{item.label}</span>
            {count && item.counter ? (
              <span
                className={cn(
                  'min-w-6 rounded-pill px-1.5 py-0.5 text-center font-number text-caption tabular-nums',
                  item.counter === 'critical-events'
                    ? 'bg-avariya text-white'
                    : 'bg-yellow text-ink',
                )}
                title={COUNTER_TITLE[item.counter]}
              >
                {count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
