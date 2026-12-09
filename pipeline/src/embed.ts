// Local embeddings for dedup. No external API: works offline after first model download.
import { DatabaseSync } from 'node:sqlite';
import { pipeline, env } from '@huggingface/transformers';

const DB = process.argv[2] ?? '../news.db';
const MODEL = 'Xenova/multilingual-e5-base'; // 768d, ru ok, ~280MB; small one merged templated series
const BATCH = 32;

env.cacheDir = new URL('../.models/', import.meta.url).pathname;

const db = new DatabaseSync(DB);
const rows = db.prepare('SELECT id, title, text FROM article WHERE embedding IS NULL ORDER BY id').all() as
  { id: number; title: string; text: string }[];
console.log(`to embed: ${rows.length}`);

const extract = await pipeline('feature-extraction', MODEL, { dtype: 'fp32' });
const update = db.prepare('UPDATE article SET embedding = ? WHERE id = ?');

for (let i = 0; i < rows.length; i += BATCH) {
  const batch = rows.slice(i, i + BATCH);
  // e5 expects "passage: " prefix; title + ~500 chars of body per README
  const inputs = batch.map(r => `passage: ${r.title}\n${r.text.replace(/\s+/g, ' ').slice(0, 500)}`);
  const out = await extract(inputs, { pooling: 'mean', normalize: true });
  const dim = out.dims[1];
  const data = out.data as Float32Array;
  db.exec('BEGIN');
  batch.forEach((r, j) => update.run(Buffer.from(data.slice(j * dim, (j + 1) * dim).buffer), r.id));
  db.exec('COMMIT');
  process.stdout.write(`\r${Math.min(i + BATCH, rows.length)}/${rows.length}`);
}
console.log('\ndone');
