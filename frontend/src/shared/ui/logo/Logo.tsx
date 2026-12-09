import Image from 'next/image';

/** viewBox официальных файлов: 1500 × 573 */
const LOGO_ASPECT = 1500 / 573;

const LOGO_SRC = {
  'color-black': '/brand/logo-color-black.svg',
  'color-white': '/brand/logo-color-white.svg',
  'mono-black': '/brand/logo-mono-black.svg',
  'mono-white': '/brand/logo-mono-white.svg',
} as const;

type LogoProps = {
  /** На жёлтом фоне по гайдлайну только `mono-black`. */
  variant?: keyof typeof LOGO_SRC;
  height?: number;
  className?: string;
};

/** Официальный логотип из дизайн-системы. Не перерисовывать и не перекрашивать. */
export function Logo({ variant = 'color-black', height = 40, className }: LogoProps) {
  return (
    <Image
      src={LOGO_SRC[variant]}
      alt="Альянс Алтын"
      width={Math.round(height * LOGO_ASPECT)}
      height={height}
      className={className}
      unoptimized
      priority
    />
  );
}
