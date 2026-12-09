import { cn } from '@/shared/lib';

const COLOR = {
  orange: 'before:bg-orange after:bg-orange',
  gray: 'before:bg-gray-600 after:bg-gray-600',
  light: 'before:bg-gray-300 after:bg-gray-300',
  white: 'before:bg-white after:bg-white',
  ink: 'before:bg-ink after:bg-ink',
} as const;

const PAD = {
  white: 'bg-white',
  ink: 'bg-ink',
  surface: 'bg-gray-100',
  transparent: 'bg-transparent',
} as const;

export type CrossColor = keyof typeof COLOR;
export type CrossPad = keyof typeof PAD;

export interface CrossProps {
  color?: CrossColor;
  /** Подложка плюса: перекрывает линию сетки, чтобы она не доходила до плюса на 14px */
  pad?: CrossPad;
  size?: 'md' | 'sm';
  className?: string;
}

/** Фирменный «+» в квадратной подложке 40×40 (20×20 на мобильных). */
export function Cross({ color = 'orange', pad = 'white', size = 'md', className }: CrossProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative inline-block flex-none transition-colors duration-450',
        'before:absolute before:top-1/2 before:left-1/2 before:-translate-1/2 before:transition-colors before:duration-450',
        'after:absolute after:top-1/2 after:left-1/2 after:-translate-1/2 after:transition-colors after:duration-450',
        size === 'md'
          ? 'size-(--cross-size) before:h-(--cross-stroke) before:w-(--cross-bar) after:h-(--cross-bar) after:w-(--cross-stroke)'
          : 'size-5 before:h-px before:w-2.5 after:h-2.5 after:w-px',
        COLOR[color],
        PAD[pad],
        className,
      )}
    />
  );
}
