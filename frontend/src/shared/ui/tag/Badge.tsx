import type { ReactNode } from 'react';

import { cn } from '@/shared/lib';

const STATUS = {
  norma: 'bg-norma text-white',
  avariya: 'bg-avariya text-white',
  orange: 'bg-orange text-white',
  yellow: 'bg-yellow text-ink',
  pending: 'bg-yellow-soft text-yellow-press',
  neutral: 'bg-gray-200 text-gray-600',
  /** Для тёмного фона */
  muted: 'bg-white/10 text-gray-300',
} as const;

export type BadgeStatus = keyof typeof STATUS;

interface BadgeProps {
  status?: BadgeStatus;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

/** Статус-пилюля 24px. Сигнальные «Норма»/«Авария» из брендбука. */
export function Badge({ status = 'neutral', dot = true, children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-pill px-3 text-caption leading-none font-medium whitespace-nowrap',
        STATUS[status],
        className,
      )}
    >
      {dot ? <span aria-hidden className="size-1.5 flex-none rounded-pill bg-current" /> : null}
      {children}
    </span>
  );
}
