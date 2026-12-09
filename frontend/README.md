# Фронтенд: индекс влияния «Альянс Алтын»

Экран руководителя: текущий индекс влияния внешней среды, его динамика, из чего он сложился и лента событий по силе влияния.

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

По умолчанию фронт работает на встроенных демо-данных. Чтобы подключить бэкенд, создайте `frontend/.env.local`:

```
NEXT_PUBLIC_API_MODE=http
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
