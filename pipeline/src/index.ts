// Hourly index replay over history: contrib, S(t), I(t), ΔI from README "Формулы", for the company and every department.
// Rewrites index_snapshot. Cluster state at t is rebuilt from articles published <= t (no look-ahead).
// Usage: node src/index.ts [db]
import type { DatabaseSync } from 'node:sqlite';
import { DELTA_MIN, DEPARTMENTS, byCluster, replay, snapshot, type Moment } from './core.ts';
import { DATASET, loadArticles, openDb, transaction } from './db.ts';
import { loadIndicators } from './indicators.ts';
import { loadParams } from './params.ts';

export function computeIndex(db: DatabaseSync, until: number): Moment[] {
  // news typed in by hand may be older than the dataset: the history still starts where the collected news start
  const { first } = db.prepare("SELECT min(published_at) first FROM article WHERE cluster_id IS NOT NULL AND url NOT LIKE 'manual:%'").get() as { first: string };
  return replay(byCluster(loadArticles(db, 'cluster_id IS NOT NULL')), loadIndicators(db), loadParams().lambda, until, Date.parse(first));
}

export function saveSnapshots(db: DatabaseSync, moments: Moment[]) {
  const params = loadParams();
  const { K, lambda, beta, w_k } = params;
  const json = JSON.stringify({ K, lambda, beta, w_k });
  const insert = db.prepare('INSERT INTO index_snapshot (ts, department, value, s_raw, params, contributions) VALUES (?, ?, ?, ?, ?, ?)');
  transaction(db, () => {
    db.exec('DELETE FROM index_snapshot');
    for (const m of moments)
      for (const department of [undefined, ...DEPARTMENTS]) {
        const s = snapshot(m, K, department);
        const contributions = s.contributions
          .filter(c => Math.abs(c.delta) >= DELTA_MIN)
          .map(c => ({ source_type: c.part.type, source_id: c.part.id, contrib: +c.part.contrib.toFixed(4), delta: +c.delta.toFixed(4) }));
        insert.run(new Date(m.t).toISOString(), department ?? null, s.value, s.S, json, JSON.stringify(contributions));
      }
  });
}

if (import.meta.main) {
  const db = openDb(process.argv[2] ?? DATASET);
  const { last } = db.prepare('SELECT max(published_at) last FROM article WHERE cluster_id IS NOT NULL').get() as { last: string };
  const moments = computeIndex(db, Date.parse(last));
  saveSnapshots(db, moments);
  const { K } = loadParams();
  const now = moments[moments.length - 1];
  console.log(`snapshots: ${moments.length} moments × ${DEPARTMENTS.length + 1}, up to ${new Date(now.t).toISOString()}`);
  console.log(`company ${snapshot(now, K).value.toFixed(2)}`);
  console.log(DEPARTMENTS.map(d => `${d} ${snapshot(now, K, d).value.toFixed(2)}`).join(', '));
}
