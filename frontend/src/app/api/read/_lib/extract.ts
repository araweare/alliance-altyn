import { Defuddle } from 'defuddle/node';
import { parseHTML } from 'linkedom';
import { extractText, getDocumentProxy } from 'unpdf';

import type { AssessRequest } from '@/shared/api';

import { readDocx } from './docx';
import { UnreadableError } from './errors';

const MAX_TEXT = 10_000;
/** Короче этого — меню или заглушка, а не новость */
const MIN_TEXT = 40;

type ArticleText = Pick<AssessRequest, 'title' | 'text'>;

const squeeze = (text: string) =>
  text
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();

/** Многие старые сайты Кыргызстана отдают windows-1251. */
function decodeHtml(body: Buffer, contentType: string) {
  const charset =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
    /<meta[^>]+charset=["']?([\w-]+)/i.exec(body.toString('latin1', 0, 4096))?.[1] ??
    'utf-8';
  try {
    return new TextDecoder(charset).decode(body);
  } catch {
    return body.toString('utf8');
  }
}

async function readHtml(html: string, url: string): Promise<ArticleText> {
  const { document } = parseHTML(html);
  // Defuddle меняет документ, поэтому заголовок берём заранее
  const heading =
    document.querySelector('meta[property="og:title"]')?.getAttribute('content') ??
    document.querySelector('h1')?.textContent;
  const article = await Defuddle(document, url);
  const { document: content } = parseHTML(`<html><body>${article.content}</body></html>`);
  content
    .querySelectorAll('script, style, figure, figcaption, table, nav, aside')
    .forEach((node: Element) => node.remove());
  content
    .querySelectorAll('p, li, br, h1, h2, h3, h4, blockquote, div')
    .forEach((node: Element) => node.append('\n'));
  return {
    title: squeeze(article.title || heading || ''),
    text: squeeze(content.body.textContent),
  };
}

async function readPdf(body: Buffer) {
  const pdf = await getDocumentProxy(new Uint8Array(body), { verbosity: 0 }).catch(() => {
    throw new UnreadableError('Этот PDF не прочитать. Вставьте сам текст новости.');
  });
  try {
    const { text } = await extractText(pdf, { mergePages: true });
    if (text.trim().length < MIN_TEXT) {
      throw new UnreadableError('В PDF нет текста, похоже на скан. Вставьте сам текст новости.');
    }
    return text;
  } finally {
    await pdf.loadingTask.destroy();
  }
}

/** Заголовка в файле нет: берём первую строку, а если она длинная — первое предложение. */
function splitTitle(text: string): ArticleText {
  const clean = squeeze(text);
  const [line = clean] = clean.split('\n');
  const [first = line] = line.length > 200 ? line.split(/(?<=[.!?…])\s/) : [line];
  return { title: first, text: clean.slice(first.length).trim() || clean };
}

function kindOf(body: Buffer, contentType: string, name: string) {
  if (body.toString('latin1', 0, 5) === '%PDF-') return 'pdf';
  if (body.toString('latin1', 0, 2) === 'PK' && /\.docx$/i.test(name)) return 'docx';
  if (/html/i.test(contentType) || /\.html?$/i.test(name)) return 'html';
  if (/^text\//i.test(contentType) || /\.(?:txt|md)$/i.test(name)) return 'text';
  return null;
}

/** Текст новости из страницы или файла: HTML, PDF, DOCX или обычный текст. */
export async function extractArticle(
  body: Buffer,
  { contentType, name, url }: { contentType: string; name: string; url: string },
): Promise<ArticleText> {
  const kind = kindOf(body, contentType, name);
  if (!kind) throw new UnreadableError('Такой файл не прочитать. Подойдут PDF, DOCX, TXT и HTML.');

  const article =
    kind === 'html'
      ? await readHtml(decodeHtml(body, contentType), url)
      : splitTitle(
          kind === 'pdf'
            ? await readPdf(body)
            : kind === 'docx'
              ? readDocx(body)
              : decodeHtml(body, contentType),
        );

  if (article.text.length < MIN_TEXT || !article.title) {
    throw new UnreadableError('На странице не нашли текста новости. Вставьте его сами.');
  }
  return { title: article.title.slice(0, 500), text: article.text.slice(0, MAX_TEXT) };
}
