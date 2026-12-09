import type { AssessRequest } from '@/shared/api';

import { ASSESS_EXAMPLES } from '../config/examples';

/** Что человек принёс на проверку. */
export type NewsSubmission =
  | { kind: 'link'; label: string; url: string }
  | { kind: 'file'; label: string; file: File }
  | { kind: 'text'; label: string; request: AssessRequest };

export const FILE_ACCEPT = '.pdf,.docx,.txt,.md,.html,.htm';
const FILE_EXTENSIONS = FILE_ACCEPT.split(',');
const PLAIN_TEXT = ['.txt', '.md'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;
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
  const title = first.trim().slice(0, 200);
  return { title, text: clean.slice(first.length).trim() || clean };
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
  if (file.size > MAX_FILE_BYTES) return 'Файл больше 10 МБ. Сохраните только текст новости.';
  if (file.size === 0) return 'Файл пустой. Выберите другой.';
  return null;
}

/**
 * Достаёт из источника текст новости. Обычный текст читаем прямо в браузере.
 * TODO(backend): скачивание страницы по ссылке и разбор PDF, DOCX, HTML. Пока вместо них
 * отдаём пример и честно помечаем это флагом isSample.
 */
export async function readSubmission(
  submission: NewsSubmission,
): Promise<{ request: AssessRequest; isSample: boolean }> {
  if (submission.kind === 'text') return { request: submission.request, isSample: false };
  if (submission.kind === 'file' && PLAIN_TEXT.includes(extensionOf(submission.file.name))) {
    const text = await submission.file.text();
    if (text.trim()) {
      return { request: { ...requestFromText(text), source: submission.label }, isSample: false };
    }
  }
  return { request: ASSESS_EXAMPLES[0]!.request, isSample: true };
}
