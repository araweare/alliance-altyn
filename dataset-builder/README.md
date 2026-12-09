# dataset-builder

Собирает новости 24.kg и economist.kg в SQLite. Только парсинг, без LLM.

```
npm install
node src/main.ts [from=2026-11-27] [db=news.db]   # Node ≥ 23.6 (нативный TS + node:sqlite)
node src/main.ts --only-24kg                      # только 24.kg
node src/main.ts --only-economist                 # только economist.kg
node src/main.ts --only-economist --browser       # economist.kg через Playwright (окно Chromium)
npm run typecheck
```

- Схема — `migrations/*.sql`, поля из `../README.md`. Применённые миграции считаются в `PRAGMA user_version`.
- Повторный запуск докачивает только новые URL (`article.url` уникален).
- Лимит: 1 запрос/с для 24.kg, 1 запрос в 3 с для economist.kg, заголовки как у браузера; сайты качаются параллельно. 3 попытки с паузой 15/30 с. Если архив economist.kg упёрся в антибот — берётся собранное, повторный запуск докачает.
- Текст статьи — markdown из defuddle. LLM-поля и `embedding` остаются `NULL`.

Источники списков:

| Сайт | Список | Фильтр по дате |
|---|---|---|
| 24.kg | `sitemaps/current/sitemap_rus_<год>.xml` (только русская версия) | `lastmod ≥ from`, затем точно по `published_at` |
| economist.kg | `/archive/page/N/` | дата в URL; остановка на первой старой статье |

У economist.kg `sitemap-posts.xml`, `/page/N/` и страницы тегов отдают «Client Challenge» (антибот), поэтому архив. `--browser` открывает страницы economist.kg (архив и статьи) в настоящем Chromium (`npx playwright install chromium`): он проходит JS-проверку. Если проверка не пройдена и в браузере — листинг останавливается. Даты сайтов в UTC+6; `from` трактуется как полночь по Бишкеку, `published_at` хранится в UTC.
