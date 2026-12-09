/**
 * Фирменные цвета для мест, куда не доходит CSS: three.js, canvas, SVG-графики.
 * Должны совпадать с токенами в src/app/_styles/globals.css. Новые цвета не добавлять.
 */
export const BRAND_COLORS = {
  yellow: '#FCB018',
  yellowSoft: '#FFECC5',
  orange: '#FF760D',
  white: '#FFFFFF',
  black: '#000000',
  ink: '#121212',
  graphite: '#262626',
  gray800: '#333333',
  gray600: '#646464',
  gray500: '#A7A7A7',
  line: '#E9E9E9',
  norma: '#00948D',
  avariya: '#E22D00',
  /** Мягкий «металл → золото» из гайдлайна */
  gradient: ['#D4D9DE', '#8F98A3', '#4A5768', '#FFB347'],
} as const;

/** Кривая и длительности анимации бренда: коротко, без пружин и отскоков. */
export const BRAND_MOTION = {
  ease: [0.4, 0, 0.2, 1] as [number, number, number, number],
  fast: 0.15,
  medium: 0.25,
  slow: 0.45,
} as const;
