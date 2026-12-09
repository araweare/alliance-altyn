import type { ComponentProps, ReactNode } from 'react';

import { cn } from '@/shared/lib';

const VARIANT = {
  primary: 'bg-yellow text-ink hover:bg-yellow-hover active:bg-yellow-press',
  secondary: 'bg-orange text-white hover:bg-orange-hover active:bg-orange-press',
  inverted: 'bg-graphite text-white hover:bg-gray-800 active:bg-ink',
  white: 'bg-white text-ink hover:bg-gray-100',
  outline:
    'bg-transparent shadow-[inset_0_0_0_1px_currentColor] hover:bg-graphite hover:text-white',
  /** Капс с растущим подчёркиванием */
  text: 'relative rounded-none bg-transparent p-0 text-body-sm font-medium uppercase after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-450 hover:after:scale-x-100',
} as const;

type ButtonProps = ComponentProps<'button'> & {
  variant?: keyof typeof VARIANT;
  size?: 'big' | 'small';
  icon?: ReactNode;
};

/** Кнопка сайта: primary — жёлтая, secondary — оранжевая, inverted — графит. */
export function Button({
  variant = 'primary',
  size = 'big',
  icon,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center gap-2 leading-[1.12] whitespace-nowrap transition-colors duration-450',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange',
        'disabled:cursor-not-allowed disabled:bg-gray-400 disabled:text-white disabled:shadow-none',
        size === 'big' ? 'rounded-button px-9 py-4 text-body' : 'rounded-md px-3 py-3 text-body-sm',
        VARIANT[variant],
        className,
      )}
      {...rest}
    >
      {icon ? (
        <span aria-hidden className="inline-flex leading-none">
          {icon}
        </span>
      ) : null}
      {children}
    </button>
  );
}
