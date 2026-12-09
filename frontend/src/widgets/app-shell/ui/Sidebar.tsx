'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { eventQueries } from '@/entities/event';
import { pipelineQueries } from '@/entities/pipeline';
import { recommendationQueries } from '@/entities/recommendation';
import { useSelectedDepartment } from '@/features/select-department';
import { useSelectedPeriod } from '@/features/select-period';
import { IS_DEMO_DATA } from '@/shared/api';
import { cn, formatTime } from '@/shared/lib';
import { Badge, Logo } from '@/shared/ui';

import { findNavItem, NAVIGATION, type NavCounter } from '../config/navigation';

function useCounters(): Record<NavCounter, number | undefined> {
  const period = useSelectedPeriod();
  const department = useSelectedDepartment();
  const events = useQuery(eventQueries.list({ period, department }));
  const advice = useQuery(recommendationQueries.list({ department }));
  return {
    'critical-events': events.data?.filter((e) => Math.abs(e.impact) >= 4).length,
    'urgent-advice': advice.data?.filter((r) => r.urgency !== 'week').length,
  };
}

/** Левое меню: разделы, счётчики того, что требует внимания, и состояние данных. */
export function Sidebar() {
  const pathname = usePathname();
  const active = findNavItem(pathname);
  const counters = useCounters();
  const { data: pipeline } = useQuery(pipelineQueries.status());

  return (
    <aside className="sticky top-0 hidden h-dvh w-64 flex-none flex-col border-r border-white/10 bg-ink lg:flex">
      <Link
        href="/"
        className="flex h-20 flex-none items-center px-6 focus-visible:outline-2 focus-visible:outline-orange"
      >
        <Logo variant="color-white" height={36} />
      </Link>

      <nav aria-label="Разделы" className="flex flex-col gap-1 px-3 pt-4">
        {NAVIGATION.map((item) => {
          const selected = item === active;
          const count = item.counter ? counters[item.counter] : undefined;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={selected ? 'page' : undefined}
              className={cn(
                'group relative flex h-11 items-center gap-3 rounded-md px-3 text-body-sm transition-colors duration-150',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange',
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
              {count ? (
                <span
                  className={cn(
                    'min-w-6 rounded-pill px-1.5 py-0.5 text-center font-number text-caption tabular-nums',
                    item.counter === 'critical-events'
                      ? 'bg-avariya text-white'
                      : 'bg-yellow text-ink',
                  )}
                  title={
                    item.counter === 'critical-events'
                      ? 'Событий с сильным влиянием'
                      : 'Советов на сегодня'
                  }
                >
                  {count}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-3 border-t border-white/10 px-6 py-5 text-caption text-gray-500">
        {pipeline ? (
          <>
            <span>Данные обновлены в {formatTime(pipeline.at)}</span>
            <span className="flex items-center gap-2">
              <span
                aria-hidden
                className={cn(
                  'size-1.5 rounded-pill',
                  pipeline.llmAvailable ? 'bg-norma' : 'bg-avariya',
                )}
              />
              {pipeline.llmAvailable ? 'LLM на связи' : 'LLM недоступна, работают правила'}
            </span>
          </>
        ) : null}
        {IS_DEMO_DATA ? (
          <Badge status="pending" className="self-start">
            Демо-данные
          </Badge>
        ) : null}
      </div>
    </aside>
  );
}
