import { Fragment } from 'react';

import { cn } from '@/shared/lib';

import { Cross, type CrossColor, type CrossPad } from '../cross/Cross';

const LINE = {
  orange: 'bg-orange',
  gray: 'bg-line',
  light: 'bg-white/15',
  white: 'bg-white/75',
  ink: 'bg-ink',
} satisfies Record<CrossColor, string>;

interface DecorLineProps {
  /** Сколько плюсов между отрезками */
  plus?: number;
  color?: CrossColor;
  pad?: CrossPad;
  size?: 'md' | 'sm';
  className?: string;
}

/** Ряд отрезков 1px и плюсов, линия не доходит до плюса на 14px. */
export function DecorLine({
  plus = 2,
  color = 'gray',
  pad = 'transparent',
  size = 'md',
  className,
}: DecorLineProps) {
  return (
    <div aria-hidden className={cn('flex w-full items-center gap-x-(--cross-gap)', className)}>
      <span className={cn('h-px flex-1', LINE[color])} />
      {Array.from({ length: plus }, (_, i) => (
        <Fragment key={i}>
          <Cross color={color} pad={pad} size={size} />
          <span className={cn('h-px flex-1', LINE[color])} />
        </Fragment>
      ))}
    </div>
  );
}
