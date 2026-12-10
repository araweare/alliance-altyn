// Open the dataset and apply pending migrations (same files and PRAGMA user_version as dataset-builder).
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Article } from './core.ts';

const MIGRATIONS = new URL('../../dataset-builder/migrations/', import.meta.url);

export const DATASET = fileURLToPath(new URL('../../news.db', import.meta.url));

export function openDb(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = OFF; PRAGMA busy_timeout = 5000;');
  const files = readdirSync(MIGRATIONS).filter(f => f.endsWith('.sql')).sort();
  const { user_version: applied } = db.prepare('PRAGMA user_version').get() as { user_version: number };
  for (let i = applied; i < files.length; i++) {
    transaction(db, () => {
      db.exec(readFileSync(new URL(files[i], MIGRATIONS), 'utf8'));
      db.exec(`PRAGMA user_version = ${i + 1}`);
    });
  }
  return db;
}

export function transaction(db: DatabaseSync, run: () => void) {
  db.exec('BEGIN');
  try {
    run();
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export const toVector = (blob: Uint8Array) => {
  const copy = Uint8Array.from(blob); // sqlite buffers may be unaligned for Float32Array
  return new Float32Array(copy.buffer, 0, copy.byteLength / 4);
};
export const toBlob = (v: Float32Array) => Buffer.from(v.buffer, v.byteOffset, v.byteLength);

const COLUMNS = `id, title, source, url, published_at, scored_by, embedding, cluster_id, relevant, impact, categories,
  departments, event_type, event_key, phase, locality, is_forecast, confidence, explanation`;

export function toArticle(r: any): Article {
  return {
    ...r,
    t: Date.parse(r.published_at),
    v: r.embedding ? toVector(r.embedding) : null,
    embedding: undefined,
    categories: JSON.parse(r.categories),
    departments: JSON.parse(r.departments),
  };
}

/** Labeled articles in published_at order. */
export function loadArticles(db: DatabaseSync, where = '1'): Article[] {
  return (db.prepare(`SELECT ${COLUMNS} FROM article WHERE relevant IS NOT NULL AND ${where} ORDER BY published_at, id`)
    .all() as any[]).map(toArticle);
}
