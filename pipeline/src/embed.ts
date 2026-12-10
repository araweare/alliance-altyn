// Local embeddings. No external API: works offline after the first model download.
import type { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { DATASET, openDb, toBlob, transaction } from './db.ts';

const MODEL = 'Xenova/multilingual-e5-base'; // 768d, ru ok; small one merged templated series
// fp16 gives the same vectors as fp32 (cosine 1.0000 on 40 articles) at half the download, 555 MB.
// q8 does not: it shifts pair cosines by −0.015, and the 0.92 threshold stops working.
const DTYPE = 'fp16';
const BATCH = 16;

let extractor: Promise<(inputs: string[], options: object) => Promise<{ data: Float32Array; dims: number[] }>> | undefined;

export function loadEmbedder() {
  extractor ??= import('@huggingface/transformers').then(({ pipeline, env }) => {
    env.cacheDir = fileURLToPath(new URL('../.models/', import.meta.url));
    return pipeline('feature-extraction', MODEL, { dtype: DTYPE }) as never;
  });
  extractor.catch(() => { extractor = undefined; }); // let the next call retry a failed download
  return extractor;
}

type Text = { title: string; text: string };

export async function embed(rows: Text[]): Promise<Float32Array[]> {
  const extract = await loadEmbedder();
  // e5 expects "passage: " prefix; title + ~500 chars of body per README
  const out = await extract(rows.map(r => `passage: ${r.title}\n${r.text.replace(/\s+/g, ' ').slice(0, 500)}`),
    { pooling: 'mean', normalize: true });
  const dim = out.dims[1];
  return rows.map((_, i) => Float32Array.from(out.data.slice(i * dim, (i + 1) * dim)));
}

export async function embedMissing(db: DatabaseSync, progress = (_done: number, _all: number) => {}) {
  const rows = db.prepare('SELECT id, title, text FROM article WHERE embedding IS NULL ORDER BY id').all() as (Text & { id: number })[];
  const update = db.prepare('UPDATE article SET embedding = ? WHERE id = ?');
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    const vectors = await embed(batch);
    transaction(db, () => batch.forEach((r, j) => update.run(toBlob(vectors[j]), r.id)));
    progress(Math.min(i + BATCH, rows.length), rows.length);
  }
  return rows.length;
}

if (import.meta.main) {
  const n = await embedMissing(openDb(process.argv[2] ?? DATASET), (done, all) => process.stdout.write(`\r${done}/${all}`));
  console.log(`\nembedded: ${n}`);
}
