'use client';

import { useQuery } from '@tanstack/react-query';

import { INDEX_LEVELS, indexQueries } from '@/entities/impact-index';
import { useSelectedDepartment } from '@/features/select-department';
import { useSelectedPeriod } from '@/features/select-period';
import { formatScore } from '@/shared/lib';
import { Skeleton } from '@/shared/ui';

/** Главная цифра: индекс сейчас и обстановка одним словом. Изменения и история — на графике рядом. */
export function IndexHero() {
  const period = useSelectedPeriod();
  const department = useSelectedDepartment();
  const { data } = useQuery(indexQueries.snapshot({ period, department }));

  return (
    <div className="@container">
      {data ? (
        <>
          {/* Цифра занимает ширину колонки, но не больше фирменного размера */}
          <p className="font-number text-index text-[length:min(var(--text-index),50cqw)] text-white tabular-nums">
            {formatScore(data.value)}
          </p>
          <p className="mt-4 text-subtitle text-gray-400">{INDEX_LEVELS[data.level].label}</p>
        </>
      ) : (
        <div aria-busy>
          <Skeleton className="h-32 w-full" />
          <Skeleton className="mt-4 h-6 w-28" />
        </div>
      )}
    </div>
  );
}
