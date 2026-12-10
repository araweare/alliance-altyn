// Label articles that have no labels yet with our own model (no LLM). LLM labels are imported by import-labels.ts.
// Usage: node src/label.ts [db]
import type { DatabaseSync } from 'node:sqlite';
import { DATASET, loadArticles, openDb, toVector, transaction } from './db.ts';
import { label, train, type Labels, type Model } from './model.ts';

export function saveLabels(db: DatabaseSync, id: number, l: Labels) {
  db.prepare(`UPDATE article SET scored_by = ?, relevant = ?, impact = ?, categories = ?, departments = ?, event_type = ?, event_key = ?,
    phase = ?, locality = ?, is_forecast = ?, confidence = ?, explanation = ? WHERE id = ?`)
    .run(l.scored_by, l.relevant, l.impact, JSON.stringify(l.categories), JSON.stringify(l.departments), l.event_type, l.event_key,
      l.phase, l.locality, l.is_forecast, l.confidence, l.explanation, id);
}

export function labelMissing(db: DatabaseSync, model: Model = train(loadArticles(db))) {
  const rows = db.prepare('SELECT id, title, text, embedding FROM article WHERE relevant IS NULL ORDER BY published_at, id').all() as any[];
  transaction(db, () => rows.forEach(r => saveLabels(db, r.id, label(model, { title: r.title, text: r.text, v: r.embedding ? toVector(r.embedding) : null }))));
  return rows.length;
}

if (import.meta.main) console.log(`labeled by own model: ${labelMissing(openDb(process.argv[2] ?? DATASET))}`);
