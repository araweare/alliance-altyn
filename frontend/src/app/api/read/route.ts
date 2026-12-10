import type { AssessRequest } from '@/shared/api';

import { UnreadableError } from './_lib/errors';
import { extractArticle } from './_lib/extract';
import { fetchPage } from './_lib/fetch-page';

/** Больше не пропустит и Vercel */
const MAX_FILE_BYTES = 4 * 1024 * 1024;

async function readLink(address: string): Promise<AssessRequest> {
  const { url, contentType, body } = await fetchPage(address);
  if (url.pathname === '/' && !url.search) {
    throw new UnreadableError('Это главная страница сайта. Нужна ссылка на саму новость.');
  }
  const article = await extractArticle(body, { contentType, name: url.pathname, url: url.href });
  return { ...article, source: url.hostname.replace(/^www\./, '') };
}

async function readFile(file: File): Promise<AssessRequest> {
  if (file.size > MAX_FILE_BYTES) {
    throw new UnreadableError('Файл больше 4 МБ. Сохраните только текст новости.');
  }
  const article = await extractArticle(Buffer.from(await file.arrayBuffer()), {
    contentType: file.type,
    name: file.name,
    url: 'https://file.invalid/',
  });
  return { ...article, source: file.name };
}

/** Ссылка ({ url }) или файл (поле file в форме) → AssessRequest: текст новости для оценки. */
export async function POST(request: Request) {
  try {
    if (request.headers.get('content-type')?.startsWith('multipart/form-data')) {
      const file = (await request.formData()).get('file');
      if (!(file instanceof File)) throw new UnreadableError('Выберите файл с новостью.');
      return Response.json(await readFile(file));
    }
    const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
    if (typeof body?.url !== 'string') throw new UnreadableError('Вставьте ссылку на новость.');
    return Response.json(await readLink(body.url));
  } catch (error) {
    if (error instanceof UnreadableError) {
      return Response.json({ error: error.message }, { status: 422 });
    }
    console.error(error);
    return Response.json(
      { error: 'Не получилось прочитать новость. Вставьте сам текст.' },
      { status: 500 },
    );
  }
}
