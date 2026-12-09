'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { IndicatorRow, indicatorQueries } from '@/entities/indicator';
import { useSelectedDepartment } from '@/features/select-department';
import { ROUTES } from '@/shared/config';
import { Skeleton } from '@/shared/ui';

/** Внешние показатели коротким списком для обзора. */
export function IndicatorsSummary() {
  const department = useSelectedDepartment();
  const { data } = useQuery(indicatorQueries.list());
  const list = data?.filter((i) => !department || i.departments.includes(department)) ?? [];

  return (
    <div className="flex h-full flex-col">
      <h2 className="text-h4 text-white">Показатели</h2>
      <p className="mt-1 text-body-sm text-gray-500">
        Цвет показывает, хорошо это для компании или плохо.
      </p>
      <div className="mt-4 flex flex-col divide-y divide-white/10">
        {data ? (
          list.length ? (
            list.map((indicator) => <IndicatorRow key={indicator.id} indicator={indicator} />)
          ) : (
            <p className="py-3 text-body-sm text-gray-500">
              Для выбранного подразделения внешних показателей нет.
            </p>
          )
        ) : (
          Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="my-3 h-9" />)
        )}
      </div>
      <Link
        href={ROUTES.indicators}
        className="mt-auto self-start pt-4 text-body-sm text-yellow hover:text-yellow-hover"
      >
        Все показатели
      </Link>
    </div>
  );
}
