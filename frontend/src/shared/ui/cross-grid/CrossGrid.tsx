import {
  Children,
  cloneElement,
  isValidElement,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';

import { cn } from '@/shared/lib';

import { Cross } from '../cross/Cross';

type Tone = 'light' | 'dark';

interface CellPlacement {
  lastCol?: boolean;
  lastRow?: boolean;
  tone?: Tone;
}

export interface CrossCellProps {
  /** Сколько колонок занимает ячейка (из `columns` сетки) */
  span?: number;
  /** Линии и плюсы ячейки подсвечиваются оранжевым при наведении */
  interactive?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  /** Проставляет CrossGrid */
  placement?: CellPlacement;
}

const LINE: Record<Tone, string> = { light: 'bg-line', dark: 'bg-white/12' };

/** Ячейка геосетки: линии сверху и слева, плюс в левом верхнем углу; справа и снизу — у крайних. */
export function CrossCell({
  span = 2,
  interactive = false,
  className,
  style,
  children,
  placement = {},
}: CrossCellProps) {
  const { lastCol = false, lastRow = false, tone = 'light' } = placement;
  const line = cn(
    'absolute z-[2] transition-colors duration-450',
    LINE[tone],
    interactive && 'group-hover/cell:bg-orange',
  );
  const cross = (position: string) => (
    <Cross
      color={tone === 'dark' ? 'gray' : 'light'}
      pad={tone === 'dark' ? 'ink' : 'white'}
      className={cn(
        'absolute z-[3] max-md:hidden',
        interactive && 'group-hover/cell:before:bg-orange group-hover/cell:after:bg-orange',
        position,
      )}
    />
  );

  return (
    <div
      className={cn(
        'relative col-span-(--xg-span) min-h-(--xg-min-h) max-md:col-span-1',
        interactive && 'group/cell hover:z-10',
        className,
      )}
      style={{ '--xg-span': span, ...style } as CSSProperties}
    >
      <span aria-hidden className={cn(line, 'inset-x-0 -top-[calc(var(--gutter)/2)] h-px')} />
      <span aria-hidden className={cn(line, 'inset-y-0 -left-[calc(var(--gutter)/2)] w-px')} />
      {lastCol ? (
        <span aria-hidden className={cn(line, 'inset-y-0 -right-[calc(var(--gutter)/2)] w-px')} />
      ) : null}
      {lastRow ? (
        <span aria-hidden className={cn(line, 'inset-x-0 -bottom-[calc(var(--gutter)/2)] h-px')} />
      ) : null}
      {cross('-top-(--cross-size) -left-(--cross-size)')}
      {lastCol ? cross('-top-(--cross-size) -right-(--cross-size)') : null}
      {lastRow ? cross('-bottom-(--cross-size) -left-(--cross-size)') : null}
      {lastCol && lastRow ? cross('-right-(--cross-size) -bottom-(--cross-size)') : null}
      {children}
    </div>
  );
}

/** Раскладывает ячейки по строкам, как это сделает CSS-сетка: нужно, чтобы знать крайние. */
function placeCells(spans: number[], columns: number) {
  const positions: { col: number; row: number; span: number }[] = [];
  let col = 0;
  let row = 0;
  for (const requested of spans) {
    const span = Math.min(columns, requested);
    if (col + span > columns) {
      col = 0;
      row += 1;
    }
    positions.push({ col, row, span });
    col += span;
    if (col >= columns) {
      col = 0;
      row += 1;
    }
  }
  return positions;
}

interface CrossGridProps {
  columns?: number;
  tone?: Tone;
  /** Минимальная высота ячейки, по умолчанию 200px */
  minHeight?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Фирменная геосетка: колонки с отступом 40px, линии 1px посередине отступа,
 * плюсы на пересечениях. Ячейки — CrossCell.
 */
export function CrossGrid({
  columns = 6,
  tone = 'light',
  minHeight = '12.5rem',
  className,
  children,
}: CrossGridProps) {
  const cells = Children.toArray(children).filter(isValidElement) as ReactElement<CrossCellProps>[];

  const positions = placeCells(
    cells.map((cell) => cell.props.span ?? 2),
    columns,
  );
  const lastRow = positions.length ? Math.max(...positions.map((p) => p.row)) : 0;

  return (
    <div
      className={cn(
        'relative grid grid-cols-[repeat(var(--xg-cols),minmax(0,1fr))] gap-(--gutter) max-md:grid-cols-1',
        className,
      )}
      style={{ '--xg-cols': columns, '--xg-min-h': minHeight } as CSSProperties}
    >
      {cells.map((cell, i) => {
        const p = positions[i]!;
        return cloneElement(cell, {
          placement: { lastCol: p.col + p.span >= columns, lastRow: p.row === lastRow, tone },
        });
      })}
    </div>
  );
}
