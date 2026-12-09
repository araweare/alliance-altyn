import type { ReactNode } from 'react';

import { cn } from '@/shared/lib';

import { Cross } from '../cross/Cross';

interface SectionTitleProps {
  children: ReactNode;
  /** label — оранжевый капс 12px; heading — заголовок 36px */
  variant?: 'label' | 'heading';
  as?: 'h2' | 'h3' | 'div';
  onDark?: boolean;
  /** Справа от линии: ссылка, счётчик, переключатель */
  aside?: ReactNode;
  className?: string;
}

/** Подпись раздела с линией и тремя плюсами на 1/7, 3/7 и 5/7 длины. */
export function SectionTitle({
  children,
  variant = 'label',
  as,
  onDark = false,
  aside,
  className,
}: SectionTitleProps) {
  const Tag = as ?? (variant === 'heading' ? 'h2' : 'div');
  const pad = onDark ? 'ink' : 'white';
  return (
    <div className={cn('flex w-full flex-wrap items-center gap-x-(--gutter) gap-y-2', className)}>
      <Tag
        className={cn(
          'flex-none',
          variant === 'label'
            ? 'text-label whitespace-nowrap text-orange'
            : cn('text-h2', onDark ? 'text-white' : 'text-ink'),
        )}
      >
        {children}
      </Tag>
      <div aria-hidden className="relative h-(--cross-size) min-w-0 flex-1">
        <span
          className={cn(
            'absolute top-1/2 right-0 -left-6 h-px -translate-y-1/2',
            onDark ? 'bg-white/15' : 'bg-line',
          )}
        />
        <Cross pad={pad} className="absolute top-0 left-[calc(14.2857%-34.29px)] max-md:hidden" />
        <Cross pad={pad} className="absolute top-0 left-[calc(42.8571%-22.86px)] max-md:hidden" />
        <Cross
          pad={pad}
          className="absolute top-0 left-[calc(71.4286%-11.43px)] max-md:right-0 max-md:left-auto"
        />
      </div>
      {aside ? <div className="flex-none">{aside}</div> : null}
    </div>
  );
}
