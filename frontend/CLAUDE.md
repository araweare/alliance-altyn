@AGENTS.md

# Фронтенд: экран руководителя

Next.js 16.5 (App Router) + React 19 + TypeScript, архитектура Feature-Sliced Design, Tailwind v4 на фирменных токенах, three.js через React Three Fiber. Пока работает на моках, потом переключается на бэкенд через `NEXT_PUBLIC_API_MODE=http`.

## Команды

```bash
npm run dev        # http://localhost:3000
npm run check      # tsc + eslint + steiger (FSD) + prettier, запускать перед коммитом
npm run build
npm run format
```

## Правила

- Архитектура и куда класть код: скил `fsd-nextjs`. Глубокие импорты в чужие слайсы запрещены линтером.
- Фирменный стиль: скил `alliance-altyn-brand`. Палитра Tailwind сброшена до фирменной, цвета для 3D и графиков — `BRAND_COLORS` из `@/shared/config`.
- 3D: скил `r3f-scenes`. Сцены только через `next/dynamic` с `ssr: false`, без загрузок из сети.
- Типы домена (событие, подразделения, категории риска, индекс) уже в `src/entities/*`; словари взяты из приложений кейса.
- Тексты интерфейса на русском, деловой тон, без восклицательных знаков и эмодзи.
