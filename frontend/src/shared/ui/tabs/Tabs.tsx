'use client';

import { cn } from '@/shared/lib';

export interface TabItem<T extends string> {
  value: T;
  label: string;
}

interface TabsProps<T extends string> {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'pill' | 'underline';
  onDark?: boolean;
  label?: string;
  className?: string;
}

/** Переключатель из UI-кита: «таблетка» (активная чёрная/белая) или подчёркивание. */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  variant = 'pill',
  onDark = false,
  label,
  className,
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn(
        'inline-flex max-w-full [scrollbar-width:none] overflow-x-auto overflow-y-hidden',
        variant === 'pill' ? 'gap-1' : 'gap-6 border-b',
        variant === 'underline' && (onDark ? 'border-white/15' : 'border-gray-200'),
        className,
      )}
    >
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.value)}
            className={cn(
              'cursor-pointer text-body-sm font-medium tracking-[-0.01em] whitespace-nowrap transition-colors duration-150',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange',
              variant === 'pill' && 'rounded-md px-4 py-3',
              variant === 'underline' && '-mb-px border-b-2 border-transparent px-0 py-3',
              onDark ? 'text-gray-500 hover:text-white' : 'text-gray-600 hover:text-ink',
              variant === 'pill' && !onDark && !selected && 'hover:bg-gray-200',
              selected &&
                variant === 'pill' &&
                (onDark
                  ? 'bg-white text-ink hover:text-ink'
                  : 'bg-black text-white hover:text-white'),
              selected &&
                variant === 'underline' &&
                (onDark ? 'border-yellow text-white' : 'border-orange text-ink'),
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
