import type { ComponentProps } from 'react';

import { cn } from '@/shared/lib';

const VARIANT = {
  /** Капс 12/500 с обводкой, как фильтры на сайте */
  outline: 'border-current px-4 text-caption font-medium uppercase',
  dark: 'bg-graphite text-white',
  ghost: 'bg-gray-200 text-ink',
  /** Для тёмного фона */
  muted: 'bg-white/10 text-white',
  yellow: 'bg-yellow text-ink',
  orange: 'bg-orange text-white',
  soft: 'bg-yellow-soft text-ink',
} as const;

export type TagVariant = keyof typeof VARIANT;

type TagProps = ComponentProps<'span'> & { variant?: TagVariant };

/** Плашка-метка из UI-кита: категория, подразделение, тип совета. */
export function Tag({ variant = 'ghost', className, ...rest }: TagProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-pill border border-transparent px-3 py-2 text-body-sm leading-none whitespace-nowrap max-sm:leading-tight max-sm:whitespace-normal',
        VARIANT[variant],
        className,
      )}
      {...rest}
    />
  );
}
