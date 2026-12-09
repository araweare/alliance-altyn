import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Фирменные размеры шрифта из globals.css, иначе tailwind-merge спутает
// `text-h1` (размер) с `text-orange` (цвет) и выкинет один из классов.
const twMerge = extendTailwindMerge<'text-label'>({
  extend: {
    // Своя утилита из globals.css, иначе её «съест» цвет текста (`text-label text-orange`).
    classGroups: { 'text-label': ['text-label'] },
    theme: {
      text: [
        'hero',
        'display-1',
        'display-2',
        'h1',
        'h2',
        'panel',
        'h3',
        'card',
        'h4',
        'subtitle',
        'body',
        'body-sm',
        'caption',
        'number-1',
        'number-2',
        'number-3',
        'index',
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
