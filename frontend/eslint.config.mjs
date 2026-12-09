import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';

/**
 * FSD, адаптированный под Next.js App Router:
 *   app (роуты Next + провайдеры) → views → widgets → features → entities → shared
 * Слой импортирует только слои ниже себя и только через публичный API (index.ts).
 * steiger не знает слой views, поэтому порядок слоёв проверяем здесь.
 */
const PUBLIC_API = [
  {
    // Внутренности слайсов; разрешена только @x-нотация для кросс-импорта сущностей.
    regex: '^@/(views|widgets|features|entities)/[^/]+/(?!@x/[^/]+$).+',
    message: 'Импортируйте слайс через его публичный API (@/layer/slice), а не внутренние файлы.',
  },
  {
    regex: '^@/shared/[^/]+/.+',
    message: 'Импортируйте сегмент shared через его index.ts (@/shared/ui, @/shared/lib…).',
  },
  {
    // src/app — это и роутинг Next, и слой app: его никто не импортирует.
    regex: '^@/app(/.*)?$',
    message: 'Слой app (роуты Next) никто не импортирует, он сам собирает остальные слои.',
  },
];

/** Запрещает импорт своего слоя и слоёв выше. Внутри своего слайса — относительные пути. */
function layerRules(layer, forbiddenRegex) {
  return {
    files: [`src/${layer}/**`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...PUBLIC_API,
            {
              regex: forbiddenRegex,
              message: `Слой ${layer} импортирует только слои ниже: app → views → widgets → features → entities → shared. Внутри своего слайса — относительные пути, другая сущность — через @x.`,
            },
          ],
        },
      ],
    },
  };
}

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  { rules: { 'no-restricted-imports': ['error', { patterns: PUBLIC_API }] } },
  layerRules('views', '^@/views(/.*)?$'),
  layerRules('widgets', '^@/(views|widgets)(/.*)?$'),
  layerRules('features', '^@/(views|widgets|features)(/.*)?$'),
  // Другая сущность доступна только через @x: @/entities/department/@x/event
  layerRules('entities', '^@/(views|widgets|features)(/.*)?$|^@/entities/[^/]+$'),
  layerRules('shared', '^@/(views|widgets|features|entities)(/.*)?$'),
  // Отключает правила форматирования, за них отвечает Prettier.
  prettier,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts']),
]);

export default eslintConfig;
