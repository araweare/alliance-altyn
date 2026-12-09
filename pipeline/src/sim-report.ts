// Cosine distribution of article pairs within 72h + samples per band, to calibrate dedup threshold.
import { DatabaseSync } from 'node:sqlite';

const DB = process.argv[2] ?? '../news.db';
const WINDOW_MS = 72 * 3600 * 1000;

const db = new DatabaseSync(DB);
const rows = (db.prepare('SELECT id, title, source, published_at, embedding FROM article WHERE embedding IS NOT NULL ORDER BY published_at').all() as
  { id: number; title: string; source: string; published_at: string; embedding: Uint8Array }[])
  .map(r => ({ ...r, t: Date.parse(r.published_at), v: new Float32Array(r.embedding.buffer, r.embedding.byteOffset, r.embedding.byteLength / 4) }));

const pairs: { s: number; a: typeof rows[0]; b: typeof rows[0] }[] = [];
for (let i = 0; i < rows.length; i++)
  for (let j = i + 1; j < rows.length && rows[j].t - rows[i].t < WINDOW_MS; j++) {
    let s = 0;
    for (let k = 0; k < rows[i].v.length; k++) s += rows[i].v[k] * rows[j].v[k];
    pairs.push({ s, a: rows[i], b: rows[j] });
  }

const sorted = pairs.map(p => p.s).sort((x, y) => x - y);
const q = (p: number) => sorted[Math.floor(p * (sorted.length - 1))].toFixed(3);
console.log(`pairs in 72h: ${pairs.length}`);
console.log(`p50 ${q(0.5)}  p90 ${q(0.9)}  p99 ${q(0.99)}  p99.9 ${q(0.999)}  max ${q(1)}`);
for (const th of [0.85, 0.88, 0.9, 0.92, 0.94])
  console.log(`>= ${th}: ${pairs.filter(p => p.s >= th).length} pairs`);

const bands: [number, number][] = [[0.95, 1.01], [0.92, 0.95], [0.9, 0.92], [0.88, 0.9], [0.86, 0.88], [0.84, 0.86]];
for (const [lo, hi] of bands) {
  const inBand = pairs.filter(p => p.s >= lo && p.s < hi);
  console.log(`\n== [${lo}, ${hi}) n=${inBand.length}`);
  // deterministic spread sample
  for (let i = 0; i < Math.min(6, inBand.length); i++) {
    const p = inBand[Math.floor(i * inBand.length / Math.min(6, inBand.length))];
    console.log(`${p.s.toFixed(3)} | ${p.a.source}: ${p.a.title}\n      | ${p.b.source}: ${p.b.title}`);
  }
}
