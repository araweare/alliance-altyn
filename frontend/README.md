# Фронтенд: индекс влияния «Альянс Алтын»

Рабочее место руководителя: индекс влияния внешней среды, что делать сегодня и на каких событиях это основано.

Разделы: Обзор (индекс, советы на сегодня, график, вклады, главные события, показатели), События (лента с поиском и фильтрами), Советы (по срочности, с событиями-основаниями), Показатели, Источники (как собираем и оцениваем данные), Проверить новость (новость на вход — оценка на выход). Фильтры по подразделению и периоду общие для всех разделов, любое событие открывается в боковой карточке.

## Запуск

Нужен Node.js 20.9 или новее (рекомендуется 24, см. `.nvmrc`).

```bash
cd frontend
npm install
npm run dev
```

Открыть http://localhost:3000.

Продакшен-сборка:

```bash
npm run build
npm start
```

## Источник данных

При загрузке фронт запрашивает `GET /api/health` у бэкенда (`altyn/api`, запуск `just api` в `altyn/`). Ответ `OK` — данные берутся с бэкенда, иначе со встроенных демо-данных, и в меню появляется пометка «Демо-данные». Адрес бэкенда по умолчанию `http://localhost:8000`, другой задаётся в `frontend/.env.local`:

```
NEXT_PUBLIC_API_URL=http://localhost:8000
```

## Стек

- Next.js 16 (App Router), React 19, TypeScript
- Feature-Sliced Design, адаптированный под Next.js: `src/app` (маршруты Next и провайдеры), `src/views` (экраны), `src/widgets`, `src/features`, `src/entities`, `src/shared`
- Контракт с бэкендом: `src/shared/api/contract.ts` (типы ответов и эндпоинты), демо-данные в `src/shared/api/mock/`
- Tailwind CSS v4 на токенах дизайн-системы «Альянс Алтын», шрифты Onest и Lato
- three.js: `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`
- Графики: visx; анимация: motion; данные: TanStack Query; состояние интерфейса: zustand; иконки: lucide-react

## Проверки

```bash
npm run check   # типы, ESLint, steiger (архитектура FSD), Prettier
```
