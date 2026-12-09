// Node сам снимает типы TypeScript, но не умеет импорты без расширения — дописываем «.ts».
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve(specifier, context, next) {
    const base = specifier.startsWith('@/')
      ? new URL(`../src/${specifier.slice(2)}`, import.meta.url)
      : specifier.startsWith('.') && context.parentURL
        ? new URL(specifier, context.parentURL)
        : null;
    if (base) {
      for (const suffix of ['.ts', '/index.ts']) {
        if (existsSync(fileURLToPath(base) + suffix)) {
          return { url: base.href + suffix, shortCircuit: true };
        }
      }
    }
    return next(specifier, context);
  },
});
