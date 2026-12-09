import fsd from '@feature-sliced/steiger-plugin';
import { defineConfig } from 'steiger';

// Линтер архитектуры Feature-Sliced Design: `npm run lint:fsd`
export default defineConfig([
  ...fsd.configs.recommended,
  {
    // Пока проект растёт, слайс с одним потребителем — это нормально.
    rules: {
      'fsd/insignificant-slice': 'off',
    },
  },
]);
