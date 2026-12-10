import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

import { UnreadableError } from './errors';

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 15_000;

/** Адрес вводит человек, поэтому внутрь сети, где работает сайт, по нему ходить нельзя. */
const internal = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 3],
] as const) {
  internal.addSubnet(net, prefix, 'ipv4');
}
// IPv4 внутри IPv6 (::ffff:127.0.0.1) BlockList сам сверяет со списком выше
for (const [net, prefix] of [
  ['::', 127],
  ['64:ff9b::', 96],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
] as const) {
  internal.addSubnet(net, prefix, 'ipv6');
}

async function assertPublic(url: URL) {
  if (!/^https?:$/.test(url.protocol) || url.port || url.username) {
    throw new UnreadableError('Подойдёт только обычная ссылка на страницу сайта.');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(host)
    ? [{ address: host, family: isIP(host) }]
    : await lookup(host, { all: true }).catch(() => {
        throw new UnreadableError('Такого сайта нет или он недоступен. Проверьте ссылку.');
      });
  if (
    addresses.some(({ address, family }) => internal.check(address, family === 6 ? 'ipv6' : 'ipv4'))
  ) {
    throw new UnreadableError('Подойдёт только обычная ссылка на страницу сайта.');
  }
}

async function readBody(response: Response) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body?.getReader();
  for (let part = await reader?.read(); part && !part.done; part = await reader?.read()) {
    const chunk = part.value;
    size += chunk.length;
    if (size > MAX_BYTES)
      throw new UnreadableError('Страница слишком большая. Вставьте сам текст новости.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export interface FetchedPage {
  url: URL;
  contentType: string;
  body: Buffer;
}

/** Скачивает страницу по ссылке: каждый переход проверяем заново, размер и время ограничены. */
export async function fetchPage(address: string): Promise<FetchedPage> {
  let url = URL.parse(address);
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  for (let i = 0; url && i <= MAX_REDIRECTS; i += 1) {
    await assertPublic(url);
    const response: Response | null = await fetch(url, {
      redirect: 'manual',
      signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; NewsReader/1.0)',
        Accept: 'text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
      },
    }).catch(() => null);
    if (!response) break;
    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location) {
      url = URL.parse(location, url);
      continue;
    }
    if (!response.ok) {
      throw new UnreadableError(
        `Сайт не открыл страницу (ответ ${response.status}). Вставьте сам текст новости.`,
      );
    }
    return {
      url,
      contentType: response.headers.get('content-type') ?? '',
      body: await readBody(response),
    };
  }
  throw new UnreadableError('Не получилось открыть ссылку. Вставьте сам текст новости.');
}
