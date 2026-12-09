---
name: fsd-nextjs
description: Правила Feature-Sliced Design для фронта в frontend/ (Next.js App Router). Использовать, когда добавляешь страницу, виджет, фичу, сущность, компонент, моки или API-клиент, и когда решаешь, в какую папку положить код.
---

# Feature-Sliced Design в этом проекте

## Раскладка

```
frontend/
  app/                 # Next.js: только маршрутизация. page.tsx реэкспортирует страницу из src/pages
  pages/README.md      # пустая заглушка, НЕ удалять: без неё Next принимает src/pages за Pages Router
  src/                 # FSD-слои
    app/               # слой app: entrypoint (провайдеры), styles (globals.css, шрифты)
    pages/             # экраны целиком: dashboard
    widgets/           # крупные самостоятельные блоки: 3D-сцена, график индекса, лента событий
    features/          # действия пользователя: фильтр периода, раскрыть событие, ввести новость
    entities/          # бизнес-сущности: event, department, indicator, impact-index
    shared/            # без бизнес-логики: ui, lib, config, api
```

Импорт только сверху вниз: `app → pages → widgets → features → entities → shared`. Слайсы одного слоя друг друга не импортируют.

## Публичный API

- У каждого слайса `index.ts`, снаружи импортируем только его: `@/entities/event`, `@/widgets/gold-ingot`.
- В `shared` у каждого сегмента свой `index.ts`: `@/shared/ui`, `@/shared/lib`, `@/shared/config`, `@/shared/api`.
- Сущность ссылается на другую сущность только через `@x`: `entities/department/@x/event.ts` → `import type { DepartmentId } from '@/entities/department/@x/event'`.
- ESLint (`no-restricted-imports`) запрещает глубокие импорты, steiger проверяет архитектуру.

## Сегменты внутри слайса

`ui/` (компоненты), `model/` (типы, сторы zustand, словари, расчёты), `api/` (запросы и моки), `lib/` (хелперы слайса), `config/`. Не называть сегменты по типу файла (`components`, `hooks`, `types`, `providers`): steiger ругается (`fsd/segments-by-purpose`).

## Данные: моки сейчас, бэкенд потом

- Моки живут в `entities/<slice>/api/` рядом с запросом и отдают данные через `mockResponse` из `@/shared/api`.
- Режим выбирает `API_MODE` из `@/shared/config` (`NEXT_PUBLIC_API_MODE=mock|http`). Запрос в `api/` возвращает одни и те же типы в обоих режимах, компоненты про режим не знают.
- Чтение — через TanStack Query (`useQuery`) в хуках сущности или фичи; ключи запросов держать в `api/` слайса.
- Локальное UI-состояние (выбранное событие, период, фильтр) — zustand-стор в `model/` фичи или виджета.

## Next.js 16.5 (это не тот Next.js из памяти)

- Перед кодом читать `frontend/AGENTS.md` и нужный раздел в `frontend/node_modules/next/dist/docs/`.
- В `next.config.ts` включены `cacheComponents` и `partialPrefetching`.
- Тяжёлое и браузерное (three.js, WebGL) — через `next/dynamic` с `ssr: false` внутри клиентского компонента (пример: `src/widgets/gold-ingot/ui/GoldIngot.tsx`).
- `app/page.tsx` — одна строка реэкспорта; логику туда не писать.

## Куда что класть

| Что | Куда |
|---|---|
| Новый экран | `src/pages/<name>/ui/<Name>Page.tsx` + `index.ts`, маршрут `app/<route>/page.tsx` |
| 3D-сцена, график индекса, лента | `src/widgets/<name>/` |
| Фильтр периода, раскрытие события, форма «новость на вход» | `src/features/<name>/` |
| Тип события, словарь подразделений, моки событий | `src/entities/<name>/` |
| Кнопка, тег, бейдж, геосетка из дизайн-системы | `src/shared/ui/<component>/` |

## Проверка

```bash
cd frontend && npm run check   # tsc + eslint + steiger + prettier
```
