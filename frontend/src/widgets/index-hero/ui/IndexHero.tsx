'use client';

import { useQuery } from '@tanstack/react-query';

import { DEPARTMENTS_BY_ID } from '@/entities/department';
import {
  INDEX_LEVELS,
  IndexScale,
  indexQueries,
  ScoreDelta,
  type ImpactIndexSnapshot,
} from '@/entities/impact-index';
import { useSelectedDepartment } from '@/features/select-department';
import { PERIOD_LABELS, useSelectedPeriod } from '@/features/select-period';
import type { Period } from '@/shared/api';
import { formatScore } from '@/shared/lib';
import { Badge, Skeleton } from '@/shared/ui';

/** Главная цифра: индекс сейчас, уровень обстановки, изменения за сутки и за период. */
export function IndexHero() {
  const period = useSelectedPeriod();
  const department = useSelectedDepartment();
  const { data } = useQuery(indexQueries.snapshot({ period, department }));

  if (!data) return <IndexHeroSkeleton />;
  return (
    <IndexHeroContent
      snapshot={data}
      period={period}
      scope={department ? DEPARTMENTS_BY_ID[department].name : 'Вся компания'}
    />
  );
}

function IndexHeroContent({
  snapshot,
  period,
  scope,
}: {
  snapshot: ImpactIndexSnapshot;
  period: Period;
  scope: string;
}) {
  const level = INDEX_LEVELS[snapshot.level];
  const start = snapshot.history[0]?.value ?? snapshot.value;

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-3">
        <Badge status={level.tone}>{level.label}</Badge>
        <span className="text-body-sm text-gray-500">{scope}</span>
      </div>

      <p className="mt-8 font-number text-index text-white tabular-nums">
        {formatScore(snapshot.value)}
      </p>
      <p className="mt-4 max-w-sm text-subtitle text-gray-300">{level.hint}</p>

      <IndexScale value={snapshot.value} className="mt-auto max-w-md pt-10" />

      <dl className="mt-8 flex gap-10">
        <Change label="За сутки" value={snapshot.change24h} />
        <Change
          label={PERIOD_LABELS[period].long.replace('за', 'За')}
          value={snapshot.value - start}
        />
      </dl>
    </div>
  );
}

function Change({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-caption text-gray-500">{label}</dt>
      <dd>
        <ScoreDelta value={value} className="text-number-3" />
      </dd>
    </div>
  );
}

function IndexHeroSkeleton() {
  return (
    <div className="flex h-full flex-col gap-8" aria-busy>
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-32 w-72" />
      <Skeleton className="mt-auto h-2 w-full max-w-md" />
      <Skeleton className="h-10 w-56" />
    </div>
  );
}
