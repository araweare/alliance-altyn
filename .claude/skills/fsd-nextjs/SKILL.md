---
name: fsd-nextjs
description: Правила Feature-Sliced Design, адаптированного под Next.js App Router, для фронта в frontend/. Использовать, когда добавляешь экран, маршрут, виджет, фичу, сущность, компонент, снимок данных или API-клиент, и когда решаешь, в какую папку положить код.
---

# FSD для Next.js в этом проекте

Чистый FSD конфликтует с Next.js: у обоих есть `app` и `pages`. Берём распространённую адаптацию (её же используют готовые скилы и шаблоны FSD + Next):

- **`src/app` — одновременно роутинг Next.js и слой app.** Отдельной корневой папки `app/` нет.
- **Слой `pages` переименован в `views`**, чтобы Next не принял его за Pages Router. Заглушка `pages/README.md` больше не нужна.
- Служебное в `src/app` лежит в приватных папках с `_` (Next не делает из них маршруты): `_providers`, `_styles`.

## Раскладка

```
frontend/src/
  app/                  # роутинг Next + слой app
    layout.tsx          # корневой layout: шрифты, globals.css, провайдеры, шаблон заголовка
    (workspace)/        # группа маршрутов с общим каркасом (меню, шапка с фильтрами, карточка события)
      layout.tsx        # <AppShell> + <EventDrawer>
      page.tsx          # «/»: одна строка, реэкспорт экрана из views
      events/page.tsx   # и так же advice, indicators, sources, check
    icon.svg
    _providers/         # QueryClient и прочие провайдеры
    _styles/            # globals.css (токены Tailwind), fonts.ts, файлы шрифтов
  views/                # экраны целиком (в чистом FSD это pages): overview, events, advice, indicators, sources, check
  widgets/              # самостоятельные блоки: каркас, индекс, график, советы, лента, конвейер, 3D-слиток
  features/             # действия пользователя: период, подразделение, открыть событие, «новость на вход»
  entities/             # бизнес-сущности: event, impact-index, indicator, recommendation, pipeline, department
  shared/               # без бизнес-логики: api (контракт, снимок данных, клиент), ui, lib, config
```

Импорт только сверху вниз: `app → views → widgets → features → entities → shared`. Слайсы одного слоя друг друга не импортируют, внутри своего слайса пути относительные.

## Публичный API

- У каждого слайса `index.ts`, снаружи импортируем только его: `@/entities/event`, `@/widgets/index-hero`.
- В `shared` у каждого сегмента свой `index.ts`: `@/shared/ui`, `@/shared/lib`, `@/shared/config`, `@/shared/api`.
- Сущность ссылается на другую сущность только через `@x`: `entities/a/@x/b.ts` → `import … from '@/entities/a/@x/b'`. Чаще проще передать нужное пропсом из виджета (так `RecommendationCard` получает названия подразделений).
- `src/app` никто не импортирует.
- Всё это проверяет ESLint (`no-restricted-imports` в `eslint.config.mjs`, включая порядок слоёв: steiger не знает слой `views`). steiger дополнительно проверяет структуру слайсов.

## Сегменты внутри слайса

`ui/` (компоненты), `model/` (сторы zustand, словари, расчёты), `api/` (query options для TanStack Query), `lib/` (хелперы слайса), `config/`. Не называть сегменты по типу файла (`components`, `hooks`, `types`, `providers`): steiger ругается (`fsd/segments-by-purpose`). В `src/app` это не действует: там приватные папки Next.

## Данные: контракт, снимок, бэкенд

- **Контракт** — `shared/api/contract.ts`: все типы ответов бэкенда (`NewsEvent`, `ImpactIndexSnapshot`, `Recommendation`, `PipelineStatus`…), интерфейс `ApiClient` и `ENDPOINTS`. Это единственный файл, который нужен бэкенду. Сущности реэкспортируют отсюда свои типы.
- **Снимок** — `shared/api/snapshot/`: тот же `ApiClient` на настоящих данных из `data.json` (пишет `pipeline/src/export.ts`, руками не править). В интерфейсе показываем бейдж «Снимок данных» (`detectApiSource`).
- **Клиент** — `api` из `@/shared/api`: бэкенд, если `GET /api/health` ответил `OK`, иначе снимок. Компоненты про источник не знают.
- **Чтение** — query options в `entities/<slice>/api/` (`eventQueries.list(query)`, `indexQueries.snapshot(period)`), в компоненте `useQuery(...)`.
- **Состояние UI**, общее для нескольких виджетов (период), — zustand-стор в `model/` фичи. Локальное — `useState`.

## Next.js 16.5 (это не тот Next.js из памяти)

- Перед кодом читать `frontend/AGENTS.md` и нужный раздел в `frontend/node_modules/next/dist/docs/`.
- В `next.config.ts` включены `cacheComponents` и `partialPrefetching`: `new Date()` и `Date.now()` в рендере дают ошибку пререндера. Время берём из данных (`snapshot.at`, `pipeline.at`), а не из часов в рендере.
- Экран в `views` — серверный компонент, который раскладывает виджеты. `'use client'` ставим у виджета, которому нужны хуки, а не у всего экрана.
- Тяжёлое и браузерное (three.js, WebGL) — через `next/dynamic` с `ssr: false` внутри клиентского компонента (пример: `src/widgets/gold-ingot/ui/GoldIngot.tsx`).
- `page.tsx` и `layout.tsx` в `src/app` — тонкие: связывают URL с экраном, логику туда не писать.
- После переноса маршрутов чистить `.next` (`rm -rf .next && npx next typegen`), иначе `tsc` ругается на старые типы маршрутов.

## Куда что класть

| Что | Куда |
|---|---|
| Новый экран | `src/views/<name>/ui/<Name>View.tsx` + `index.ts`, маршрут `src/app/<route>/page.tsx` |
| Блок экрана: индекс, советы, график, лента, 3D-сцена | `src/widgets/<name>/` |
| Переключатель периода, фильтр, раскрытие события, форма «новость на вход» | `src/features/<name>/` |
| Словари, query options и простой UI сущности (карточка совета, шкала индекса) | `src/entities/<name>/` |
| Новый тип ответа или эндпоинт | `src/shared/api/contract.ts`, затем метод в `http-api.ts` и `snapshot/api.ts`, ответ в `pipeline/src/view.ts` и `server.ts` |
| Кнопка, тег, бейдж, табы, геосетка из дизайн-системы | `src/shared/ui/<component>/` |
| Форматирование чисел и дат («−1,8», «5 минут назад») | `src/shared/lib/format.ts` |

## Проверка

```bash
cd frontend && npm run check   # tsc + eslint + steiger + prettier
```
