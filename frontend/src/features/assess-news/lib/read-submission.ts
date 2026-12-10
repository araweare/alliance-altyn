import type { AssessRequest } from '@/shared/api';

/** Что человек принёс на проверку. */
export type NewsSubmission =
  | { kind: 'link'; label: string; url: string }
  | { kind: 'file'; label: string; file: File }
  | { kind: 'text'; label: string; request: AssessRequest };

export const FILE_ACCEPT = '.pdf,.docx,.txt,.md,.html,.htm';
const FILE_EXTENSIONS = FILE_ACCEPT.split(',');
const PLAIN_TEXT = ['.txt', '.md'];
const MAX_FILE_BYTES = 4 * 1024 * 1024;
/** Короче этого — скорее опечатка в адресе, чем текст новости */
const MIN_TEXT_LENGTH = 40;

function extensionOf(name: string) {
  return name.slice(name.lastIndexOf('.')).toLowerCase();
}

function parseLink(value: string) {
  if (/\s/.test(value)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url : null;
  } catch {
    return null;
  }
}

/** Первое предложение — заголовок, остальное — текст. */
function requestFromText(text: string): AssessRequest {
  const clean = text.trim();
  const [first = clean] = clean.split(/\n|(?<=[.!?…])\s/);
  return {
    title: first
      .trim()
      .replace(/(?<!\.)\.$/, '')
      .slice(0, 300),
    text: clean.slice(first.length).trim() || clean,
  };
}

/** Строка из поля: ссылка или сам текст новости. null — ни то ни другое. */
export function parseInput(value: string): NewsSubmission | null {
  const clean = value.trim();
  const url = parseLink(clean);
  if (url) return { kind: 'link', label: url.hostname.replace(/^www\./, ''), url: url.href };
  if (clean.length < MIN_TEXT_LENGTH) return null;
  return { kind: 'text', label: 'Текст новости', request: requestFromText(clean) };
}

/** Почему файл не подходит. null — подходит. */
export function fileProblem(file: File) {
  if (!FILE_EXTENSIONS.includes(extensionOf(file.name))) {
    return 'Этот файл не прочитать. Подойдут PDF, DOCX, TXT и HTML.';
  }
  if (file.size > MAX_FILE_BYTES) return 'Файл больше 4 МБ. Сохраните только текст новости.';
  if (file.size === 0) return 'Файл пустой. Выберите другой.';
  return null;
}

/** Не получилось прочитать источник. Текст ошибки можно показать человеку. */
export class ReadError extends Error {}

/** Ссылку, PDF, DOCX и HTML читает маршрут сайта /api/read: браузер чужую страницу не откроет. */
async function readOnServer(init: RequestInit): Promise<AssessRequest> {
  const response = await fetch('/api/read', { method: 'POST', ...init }).catch(() => null);
  const body = await response?.json().catch(() => null);
  if (response?.ok && body) return body as AssessRequest;
  throw new ReadError(body?.error ?? 'Не получилось прочитать новость. Вставьте сам текст.');
}

/** Достаёт из источника текст новости. Обычный текст читаем прямо в браузере. */
export async function readSubmission(submission: NewsSubmission): Promise<AssessRequest> {
  if (submission.kind === 'text') return submission.request;
  if (submission.kind === 'link') {
    return readOnServer({
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: submission.url }),
    });
  }
  if (PLAIN_TEXT.includes(extensionOf(submission.file.name))) {
    const text = (await submission.file.text()).trim();
    if (text.length < MIN_TEXT_LENGTH) {
      throw new ReadError(
        'В файле слишком мало текста. Нужны хотя бы заголовок и пара предложений.',
      );
    }
    return { ...requestFromText(text), source: submission.label };
  }
  const form = new FormData();
  form.set('file', submission.file);
  return readOnServer({ body: form });
}
