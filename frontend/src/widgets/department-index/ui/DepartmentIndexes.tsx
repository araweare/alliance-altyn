'use client';

import { useQuery } from '@tanstack/react-query';

import { DEPARTMENTS_BY_ID } from '@/entities/department';
import { indexQueries, ScoreDelta, type DepartmentIndex } from '@/entities/impact-index';
import { useDepartmentStore } from '@/features/select-department';
import { cn, plural } from '@/shared/lib';
import { Skeleton } from '@/shared/ui';

/** Индекс каждого подразделения на одной шкале −5…+5: кому внешняя среда мешает, а кому помогает. */
export function DepartmentIndexes() {
  const { data } = useQuery(indexQueries.departments());
  const selected = useDepartmentStore((state) => state.department);
  const setDepartment = useDepartmentStore((state) => state.setDepartment);

  const active = (data ?? []).filter((d) => d.events > 0).sort((a, b) => a.value - b.value);
  const quiet = (data ?? []).filter((d) => d.events === 0);

  return (
    <section className="flex h-full flex-col" aria-labelledby="departments-title">
      <h2 id="departments-title" className="text-h4 text-white">
        Индекс по подразделениям
      </h2>
      <p className="mt-1 max-w-3xl text-body-sm text-gray-500">
        Та же формула, но только по событиям, которые касаются подразделения. Цены и погода в цифрах
        входят в индекс компании. Нажмите на строку, и весь экран покажет обстановку для этого
        подразделения.
      </p>
      {data ? (
        <ul className="mt-6 gap-x-(--gutter) md:columns-2">
          {active.map((item) => (
            <li key={item.department} className="break-inside-avoid">
              <Row
                item={item}
                isSelected={item.department === selected}
                onSelect={() =>
                  setDepartment(item.department === selected ? null : item.department)
                }
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-6 grid gap-x-(--gutter) gap-y-5 md:grid-cols-2">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      )}
      {quiet.length ? (
        <p className="mt-6 text-body-sm text-gray-500">
          Сейчас нет событий для подразделений:{' '}
          {quiet.map((d) => DEPARTMENTS_BY_ID[d.department].short).join(', ')}.
        </p>
      ) : null}
    </section>
  );
}

interface RowProps {
  item: DepartmentIndex;
  isSelected: boolean;
  onSelect: () => void;
}

function Row({ item, isSelected, onSelect }: RowProps) {
  const { name, short } = DEPARTMENTS_BY_ID[item.department];
  const isRisk = item.value < 0;
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      title={name}
      onClick={onSelect}
      className={cn(
        'group -mx-3 flex w-[calc(100%+1.5rem)] cursor-pointer flex-col gap-1.5 rounded-md px-3 py-2.5 text-left transition-colors duration-150',
        'hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-orange',
        isSelected && 'bg-white/8',
      )}
    >
      <span className="flex w-full items-center gap-4">
        <span
          className={cn(
            'w-32 flex-none truncate text-body-sm sm:w-36',
            isSelected ? 'text-yellow' : 'text-white',
          )}
        >
          {short}
        </span>
        {/* Ноль посередине: влево риск, вправо возможность */}
        <span aria-hidden className="relative h-2 min-w-0 flex-1 rounded-pill bg-white/6">
          <span
            className={cn(
              'absolute inset-y-0 transition-[width] duration-450',
              isRisk ? 'right-1/2 rounded-l-pill bg-avariya' : 'left-1/2 rounded-r-pill bg-norma',
            )}
            style={{ width: `${(Math.abs(item.value) / 5) * 50}%` }}
          />
          <span className="absolute inset-y-[-3px] left-1/2 w-px bg-gray-500" />
        </span>
        <ScoreDelta value={item.value} className="w-11 flex-none text-right text-body" />
      </span>
      {item.top ? (
        <span className="truncate text-caption text-gray-500 group-hover:text-gray-300">
          {item.events} {plural(item.events, ['событие', 'события', 'событий'])}, главное:{' '}
          {item.top.label}
        </span>
      ) : null}
    </button>
  );
}
