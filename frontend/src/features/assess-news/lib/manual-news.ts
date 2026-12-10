import type { AssessRequest } from '@/shared/api';

/** Новость по полям, как её заполняют на сайте издания. Дата — ГГГГ-ММ-ДД, как у поля ввода. */
export interface ManualNews {
  title: string;
  text: string;
  source: string;
  date: string;
}

export const EMPTY_NEWS: ManualNews = { title: '', text: '', source: '', date: '' };

/** Индекс показывает последние 30 дней, более старую новость сервер не примет */
const MAX_AGE_DAYS = 30;
const MIN_TITLE_LENGTH = 10;

function isoDate(daysAgo = 0) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const today = () => isoDate();
export const oldestDate = () => isoDate(MAX_AGE_DAYS - 1);

/** Что не так с полями. null — можно отправлять. */
export function manualProblem({ title, date }: ManualNews) {
  if (title.trim().length < MIN_TITLE_LENGTH) {
    return 'Напишите заголовок новости целиком: по нему система в первую очередь узнаёт событие.';
  }
  if (date && date > today()) return 'Дата ещё не наступила. Укажите, когда новость вышла.';
  if (date && date < oldestDate()) {
    return 'Индекс считается за последние 30 дней. Укажите дату не раньше.';
  }
  return null;
}

export function requestFromFields({ title, text, source, date }: ManualNews): AssessRequest {
  // Время публикации не спрашиваем: новость вышла в этот же час выбранного дня
  const now = new Date();
  const at = date ? new Date(`${date}T${now.toTimeString().slice(0, 8)}`) : now;
  return {
    title: title.trim(),
    text: text.trim() || title.trim(),
    source: source.trim() || undefined,
    publishedAt: at.toISOString(),
  };
}
