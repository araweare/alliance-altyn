'use client';

import { useQuery } from '@tanstack/react-query';

import { DEPARTMENTS_BY_ID } from '@/entities/department';
import { ScoreDelta } from '@/entities/impact-index';
import {
  formatIndicatorChange,
  formatIndicatorValue,
  indicatorQueries,
  indicatorTone,
  type ExternalIndicator,
} from '@/entities/indicator';
import { useSelectedDepartment } from '@/features/select-department';
import { BRAND_COLORS } from '@/shared/config';
import { cn, formatAgo } from '@/shared/lib';
import { CrossCell, CrossGrid, Skeleton, Sparkline, Tag } from '@/shared/ui';

/** Внешние показатели крупно: значение, динамика за месяц, вклад в индекс, кого касается. */
export function IndicatorsBoard() {
  const department = useSelectedDepartment();
  const { data } = useQuery(indicatorQueries.list());
  const list = data?.filter((i) => !department || i.departments.includes(department));

  return (
    <div className="flex flex-col gap-(--gutter)">
      <p className="max-w-2xl text-body text-gray-400">
        Цвет показывает влияние на компанию, а не направление: дорожающее золото — плюс, дорожающий
        дизель — минус. Вклад — сколько пунктов показатель добавляет к индексу сейчас.
      </p>
      {list ? (
        list.length ? (
          <CrossGrid tone="dark" minHeight="22rem">
            {list.map((indicator) => (
              <CrossCell key={indicator.id} span={list.length % 3 === 0 ? 2 : 3}>
                <IndicatorCard indicator={indicator} />
              </CrossCell>
            ))}
          </CrossGrid>
        ) : (
          <p className="text-subtitle text-gray-400">
            Для выбранного подразделения внешних показателей нет.
          </p>
        )
      ) : (
        <div className="grid gap-10 md:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      )}
    </div>
  );
}

function IndicatorCard({ indicator }: { indicator: ExternalIndicator }) {
  const tone = indicatorTone(indicator);
  const values = indicator.history.map((p) => p.value);

  return (
    <article className="flex h-full flex-col">
      <header className="flex items-start justify-between gap-4">
        <h2 className="text-h4 text-white">{indicator.name}</h2>
        <span className="flex-none text-caption text-gray-500">
          {formatAgo(indicator.updatedAt)}
        </span>
      </header>

      <p className="mt-6 flex items-baseline gap-2">
        <span className="font-number text-number-2 text-white tabular-nums">
          {formatIndicatorValue(indicator)}
        </span>
        <span className="text-body-sm text-gray-500">{indicator.unit}</span>
      </p>
      <p
        className={cn(
          'mt-1 font-number text-body-sm tabular-nums',
          tone === 'avariya' ? 'text-avariya' : tone === 'norma' ? 'text-norma' : 'text-gray-500',
        )}
      >
        {formatIndicatorChange(indicator)} за 7 дней
      </p>

      <Sparkline
        values={values}
        color={BRAND_COLORS[tone]}
        width={320}
        height={64}
        fluid
        className="mt-6"
      />

      <div className="mt-auto flex flex-col gap-4 pt-6">
        <div className="flex items-baseline gap-3 text-body-sm text-gray-400">
          Вклад в индекс
          <ScoreDelta value={indicator.contribution} digits={2} className="text-h4" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {indicator.departments.map((id) => (
            <Tag key={id} variant="muted" className="px-2.5 py-1.5 text-caption">
              {DEPARTMENTS_BY_ID[id].short}
            </Tag>
          ))}
        </div>
      </div>
    </article>
  );
}
