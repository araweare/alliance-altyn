import { cn } from '@/shared/lib';

/** Заглушка на время загрузки данных. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-sm bg-white/8', className)} />;
}
