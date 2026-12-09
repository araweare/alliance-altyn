// Hourly index replay over history: contrib_c, S(t), I(t), ΔI_c from README "Формулы". Rewrites index_snapshot.
// Cluster state at t is rebuilt from member articles published <= t: final cluster aggregates would leak the future.
// No indicator data yet, so S = Σ contrib_c (λ term absent).
// Usage: node src/index.ts [db]
import { DatabaseSync } from 'node:sqlite';

const DB = process.argv[2] ?? '../news.db';
const HOUR = 3600e3, DAY = 24 * HOUR;
const W: Record<string, number> = { econ: 0.30, tech: 0.25, pol: 0.20, nat: 0.15, soc: 0.10 };
const PROX: Record<string, number> = { jerooy: 1.0, talas: 0.9, kg: 0.7, world: 0.5 };
const HALF_LIFE_D: Record<string, number> = {
  market: 2, incident: 5, weather_disaster: 5, community: 7, infrastructure: 7, technology: 14, regulation: 30, other: 7,
};
const LOCALITY_RANK = ['jerooy', 'talas', 'kg', 'world'];
const I_MEDIAN = 1.5; // target median |I| ("обычная неделя")
const DELTA_MIN = 0.05;

type Article = {
  id: number; cluster_id: number; source: string; published_at: string; t: number;
  relevant: number; impact: number; categories: Record<string, number>;
  event_type: string; phase: string; locality: string; is_forecast: number; confidence: number;
};

const db = new DatabaseSync(DB);
const rows = (db.prepare(`SELECT id, cluster_id, source, published_at, relevant, impact, categories,
    event_type, phase, locality, is_forecast, confidence
  FROM article WHERE cluster_id IS NOT NULL ORDER BY published_at, id`).all() as any[])
  .map(r => ({ ...r, t: Date.parse(r.published_at), categories: JSON.parse(r.categories) })) as Article[];
const byCluster = new Map<number, Article[]>();
for (const a of rows) byCluster.set(a.cluster_id, [...(byCluster.get(a.cluster_id) ?? []), a]);

const t0 = Math.ceil(rows[0].t / HOUR) * HOUR;
const t1 = Math.ceil(rows[rows.length - 1].t / HOUR) * HOUR;

// pass 1: linear contributions per hour
const snaps: { t: number; S: number; parts: { id: number; contrib: number }[] }[] = [];
for (let t = t0; t <= t1; t += HOUR) {
  const parts: { id: number; contrib: number }[] = [];
  for (const [id, all] of byCluster) {
    // same aggregation as cluster.ts, on the prefix known at t
    const m = all.filter(a => a.t <= t);
    if (!m.length) continue;
    const w = m.map(a => a.relevant * a.confidence);
    const wSum = w.reduce((s, x) => s + x, 0);
    const byImpact = m.map((a, i) => ({ x: a.impact, w: w[i] })).sort((p, q) => p.x - q.x);
    let acc = 0, impact = byImpact[0].x;
    for (const p of byImpact) { acc += p.w; if (acc >= wSum / 2) { impact = p.x; break; } }
    if (impact === 0) continue;

    const cats = Object.keys(W).map(k => Math.max(...m.map(a => a.categories[k])));
    const catSum = cats.reduce((s, x) => s + x, 0);
    const wCat = catSum ? Object.keys(W).reduce((s, k, i) => s + W[k] * cats[i], 0) / catSum : 0;

    const types = new Map<string, number>();
    m.forEach(a => types.set(a.event_type, (types.get(a.event_type) ?? 0) + 1));
    const eventType = [...types].sort((p, q) => q[1] - p[1])[0][0];

    const locality = LOCALITY_RANK[Math.min(...m.map(a => LOCALITY_RANK.indexOf(a.locality)))];
    // world gold price hits revenue directly
    const prox = eventType === 'market' ? 1.0 : PROX[locality];
    const cov = Math.min(1 + 0.2 * Math.log(new Set(m.map(a => a.source)).size), 1.5);
    const relSum = m.reduce((s, a) => s + a.relevant, 0);
    const confidence = m.reduce((s, a) => s + a.confidence * a.relevant, 0) / relSum;
    const conf = confidence * (m.every(a => a.is_forecast) ? 0.6 : 1.0);

    const end = m.find(a => a.phase === 'end');
    const dt = end ? t - end.t : t - m[m.length - 1].t;
    const decay = Math.exp(-Math.LN2 * dt / ((end ? 1 : HALF_LIFE_D[eventType]) * DAY));

    parts.push({ id, contrib: impact * wCat * prox * cov * conf * decay });
  }
  snaps.push({ t, S: parts.reduce((s, p) => s + p.contrib, 0), parts });
}

// pass 2: K from history, then I and ΔI
const absS = snaps.map(s => Math.abs(s.S)).sort((a, b) => a - b);
const medS = absS[Math.floor(absS.length / 2)];
const K = medS / Math.atanh(I_MEDIAN / 5);
const params = JSON.stringify({ K, lambda: null, beta: 1.5, w_k: W });

const insert = db.prepare('INSERT INTO index_snapshot (ts, value, s_raw, params, contributions) VALUES (?, ?, ?, ?, ?)');
db.exec('BEGIN');
db.exec('DELETE FROM index_snapshot');
for (const s of snaps) {
  const I = 5 * Math.tanh(s.S / K);
  const contributions = s.parts
    .map(p => ({ source_type: 'cluster', source_id: p.id, contrib: p.contrib, delta: I - 5 * Math.tanh((s.S - p.contrib) / K) }))
    .filter(c => Math.abs(c.delta) >= DELTA_MIN)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  insert.run(new Date(s.t).toISOString(), I, s.S, params, JSON.stringify(contributions));
}
db.exec('COMMIT');

console.log(`snapshots: ${snaps.length} (${new Date(t0).toISOString()} .. ${new Date(t1).toISOString()}), median |S| ${medS.toFixed(3)}, K ${K.toFixed(3)}`);
