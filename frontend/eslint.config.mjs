import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // FSD: в другие слайсы ходим только через публичный API (index.ts), без глубоких импортов.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              // Внутренности слайсов; разрешена только @x-нотация для кросс-импорта сущностей.
              regex: '^@/(pages|widgets|features|entities)/[^/]+/(?!@x/[^/]+$).+',
              message:
                'Импортируйте слайс через его публичный API (@/layer/slice), а не внутренние файлы.',
            },
            {
              regex: '^@/shared/[^/]+/.+',
              message:
                'Импортируйте сегмент shared через его index.ts (@/shared/ui, @/shared/lib…).',
            },
            {
              regex: '^@/app/(?!styles/globals\\.css$).+',
              message: 'Слой app импортируется через @/app (кроме глобальных стилей).',
            },
          ],
        },
      ],
    },
  },
  // Отключает правила форматирования, за них отвечает Prettier.
  prettier,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts']),
]);

export default eslintConfig;
