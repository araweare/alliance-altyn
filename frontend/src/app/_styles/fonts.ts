import { Lato } from 'next/font/google';
import localFont from 'next/font/local';

/** Onest — основной шрифт бренда (официальный файл из дизайн-системы). */
export const onest = localFont({
  src: './fonts/Onest-VariableFont_wght.ttf',
  variable: '--font-onest',
  weight: '100 900',
  display: 'swap',
});

/** Lato — для крупных цифр: индекс, KPI, показатели. */
export const lato = Lato({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-lato',
  display: 'swap',
});

export const fontVariables = `${onest.variable} ${lato.variable}`;
