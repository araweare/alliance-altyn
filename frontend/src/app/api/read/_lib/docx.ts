import { inflateRawSync } from 'node:zlib';

import { UnreadableError } from './errors';

const CENTRAL_HEADER = 0x02014b50;
const END_OF_DIRECTORY = 0x06054b50;
const MAX_XML_BYTES = 20 * 1024 * 1024;

/** Достаёт один файл из zip-архива. Отдельная библиотека ради этого не нужна. */
function unzipEntry(zip: Buffer, name: string): Buffer | null {
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== END_OF_DIRECTORY) end -= 1;
  if (end < 0) return null;
  let at = zip.readUInt32LE(end + 16);
  while (zip.readUInt32LE(at) === CENTRAL_HEADER) {
    const method = zip.readUInt16LE(at + 10);
    const size = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const local = zip.readUInt32LE(at + 42);
    if (zip.toString('utf8', at + 46, at + 46 + nameLength) === name) {
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(start, start + size);
      return method === 0 ? data : inflateRawSync(data, { maxOutputLength: MAX_XML_BYTES });
    }
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return null;
}

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };

const decodeXml = (text: string) =>
  text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (match, hex, decimal, named) => {
    if (named) return ENTITIES[named] ?? match;
    const code = hex ? parseInt(hex, 16) : Number(decimal);
    return code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });

/** Текст документа Word: абзац за абзацем. */
export function readDocx(file: Buffer): string {
  let xml: string | undefined;
  try {
    xml = unzipEntry(file, 'word/document.xml')?.toString('utf8');
  } catch {
    // битый архив: ниже скажем, что файл не прочитать
  }
  if (!xml)
    throw new UnreadableError('Этот документ Word не прочитать. Вставьте сам текст новости.');
  return xml
    .split('</w:p>')
    .map((paragraph) =>
      decodeXml(
        paragraph
          .replace(/<w:(?:tab|br)\b[^>]*>/g, ' ')
          .replace(/<w:instrText[\s\S]*?<\/w:instrText>/g, '')
          .replace(/<[^>]+>/g, ''),
      ).trim(),
    )
    .filter(Boolean)
    .join('\n');
}
