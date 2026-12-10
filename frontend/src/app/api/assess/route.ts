import type { AssessRequest } from '@/shared/api';

import { assessNews } from './_lib/assess';

const MAX_TEXT = 10_000;

function readRequest(body: unknown): AssessRequest | null {
  if (!body || typeof body !== 'object') return null;
  const { title, text, source, publishedAt } = body as Record<string, unknown>;
  if (typeof title !== 'string' || typeof text !== 'string') return null;
  if (!title.trim() || !text.trim()) return null;
  return {
    title: title.trim().slice(0, 500),
    text: text.trim().slice(0, MAX_TEXT),
    source: typeof source === 'string' && source.trim() ? source.trim().slice(0, 200) : undefined,
    publishedAt:
      typeof publishedAt === 'string' && !Number.isNaN(Date.parse(publishedAt))
        ? publishedAt
        : undefined,
  };
}

/** POST AssessRequest → AssessResult: «новость на вход» для страницы «Проверить новость». */
export async function POST(request: Request) {
  const body = readRequest(await request.json().catch(() => null));
  if (!body) {
    return Response.json({ error: 'Нужны заголовок и текст новости' }, { status: 400 });
  }
  return Response.json(await assessNews(body, Date.now()));
}
