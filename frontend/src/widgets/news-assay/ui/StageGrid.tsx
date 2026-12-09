import type { CSSProperties } from 'react';

import { cn } from '@/shared/lib';
import { Cross } from '@/shared/ui';

/** Рамка вокруг объекта, доли ширины и высоты сцены */
export interface StageFrame {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const GAP = 'calc(var(--cross-bar) / 2 + var(--cross-gap))';
const MOVE = 'transition-[left,right,top,bottom] duration-1300 ease-standard';

const percent = (value: number) => `${value * 100}%`;
/** Отрезок между двумя плюсами, который не доходит до них на 14px */
const segment = (
  from: number,
  to: number,
  [start, end]: ['left', 'right'] | ['top', 'bottom'],
): CSSProperties => ({
  [start]: `calc(${percent(from)} + ${GAP})`,
  [end]: `calc(${percent(1 - to)} + ${GAP})`,
});

/**
 * Фирменная геосетка на всю сцену. Её центральная ячейка — «прицел»: она держит в рамке объект
 * и переезжает за ним, когда лист превращается в воронку, а потом в слиток.
 */
export function StageGrid({ frame }: { frame: StageFrame }) {
  const columns = [frame.left, frame.right];
  const rows = [frame.top, frame.bottom];
  const columnEdges = [0, ...columns, 1];
  const rowEdges = [0, ...rows, 1];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {columns.flatMap((x, column) =>
        [0, 1, 2].map((i) => (
          <span
            key={`v${column}-${i}`}
            className={cn('absolute w-px', MOVE, i === 1 ? 'bg-white/20' : 'bg-white/8')}
            style={{
              left: percent(x),
              ...segment(rowEdges[i]!, rowEdges[i + 1]!, ['top', 'bottom']),
            }}
          />
        )),
      )}
      {rows.flatMap((y, row) =>
        [0, 1, 2].map((i) => (
          <span
            key={`h${row}-${i}`}
            className={cn('absolute h-px', MOVE, i === 1 ? 'bg-white/20' : 'bg-white/8')}
            style={{
              top: percent(y),
              ...segment(columnEdges[i]!, columnEdges[i + 1]!, ['left', 'right']),
            }}
          />
        )),
      )}
      {rows.flatMap((y, row) =>
        columns.map((x, column) => (
          <span
            key={`${column}-${row}`}
            className={cn('absolute flex -translate-1/2', MOVE)}
            style={{ left: percent(x), top: percent(y) }}
          >
            <Cross pad="transparent" color="orange" />
          </span>
        )),
      )}
    </div>
  );
}
