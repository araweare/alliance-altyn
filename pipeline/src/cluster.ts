// Rebuild clusters from scratch: articles with relevant >= 0.3 in published_at order, rules from README "Дедупликация".
// Usage: node src/cluster.ts [db]
import { DatabaseSync } from 'node:sqlite';

const DB = process.argv[2] ?? '../news.db';
const RELEVANT_MIN = 0.3;
// e5 cosines are compressed (p50 0.79, p99 0.87): 0.85 merges unrelated news. 0.88..0.92 "same event_type" zone
// was tried and dropped: a topic centroid (energy, currency) pulls in every news of that topic.
const DUP_COS = 0.92;
const DUP_WINDOW_MS = 72 * 3600e3;
const STORY_WINDOW_MS = 30 * 24 * 3600e3;
const LOCALITY_RANK = ['jerooy', 'talas', 'kg', 'world'];
const CATS = ['econ', 'pol', 'soc', 'tech', 'nat'];

type Article = {
  id: number; source: string; published_at: string; t: number; v: Float32Array;
  relevant: number; impact: number; categories: Record<string, number>; departments: string[];
  event_type: string; event_key: string; phase: string; locality: string; is_forecast: number; confidence: number;
};
type Cluster = {
  key: string; status: 'open' | 'resolved'; resolved_at: string | null; centroid: Float32Array;
  members: Article[]; first: number; last: number;
};

// Exact match after normalization: key embeddings were checked and glue different stories
// ("перевал Талдык" ~ "перевал Тоо-Ашуу" 0.94), so no fuzzy match.
const normKey = (k: string) => k.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();

const modeType = (m: Article[]) => {
  const n = new Map<string, number>();
  m.forEach(a => n.set(a.event_type, (n.get(a.event_type) ?? 0) + 1));
  return [...n].sort((p, q) => q[1] - p[1])[0][0]; // ties: first seen
};

const db = new DatabaseSync(DB);
const articles: Article[] = (db.prepare(`SELECT id, source, published_at, embedding, relevant, impact, categories, departments,
    event_type, event_key, phase, locality, is_forecast, confidence
  FROM article WHERE relevant >= ? AND embedding IS NOT NULL ORDER BY published_at, id`).all(RELEVANT_MIN) as any[])
  .map(r => ({
    ...r, t: Date.parse(r.published_at),
    v: new Float32Array(r.embedding.buffer, r.embedding.byteOffset, r.embedding.byteLength / 4),
    categories: JSON.parse(r.categories), departments: JSON.parse(r.departments),
  }));

const clusters: Cluster[] = [];
const stats = { dup: 0, story: 0, created: 0 };

for (const a of articles) {
  const key = normKey(a.event_key);
  let best: Cluster | undefined, bestCos = -1, rule = '';
  for (const c of clusters) {
    // phase=start after resolved opens a new cluster (pass closed again)
    if (c.status === 'resolved' && a.phase === 'start') continue;
    // window from first_seen: from last_seen, daily series (digests, rates) chain into one cluster forever
    const dt = a.t - c.first;
    let cos = 0;
    for (let k = 0; k < a.v.length; k++) cos += a.v[k] * c.centroid[k];
    if (dt < DUP_WINDOW_MS && cos >= DUP_COS && cos > bestCos) { best = c; bestCos = cos; rule = 'dup'; }
  }
  if (!best) {
    // story continuation: latest open cluster with the same key
    for (const c of clusters)
      if (c.status === 'open' && c.key === key && a.t - c.last < STORY_WINDOW_MS && (!best || c.last > best.last)) best = c;
    if (best) rule = 'story';
  }
  if (best) {
    const n = best.members.length;
    const sum = best.centroid.map((x, k) => x * n + a.v[k]);
    const norm = Math.hypot(...sum);
    best.centroid = sum.map(x => x / norm);
    best.members.push(a);
    best.last = Math.max(best.last, a.t);
    stats[rule as 'dup' | 'story']++;
  } else {
    best = { key, status: 'open', resolved_at: null, centroid: a.v, members: [a], first: a.t, last: a.t };
    clusters.push(best);
    stats.created++;
  }
  if (a.phase === 'end' && best.status === 'open') { best.status = 'resolved'; best.resolved_at = a.published_at; }
}

const insert = db.prepare(`INSERT INTO cluster (centroid, event_key, event_type, status, first_seen, last_seen, resolved_at,
  n_articles, n_sources, impact, categories, departments, locality, is_forecast, confidence, representative_id)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
const link = db.prepare('UPDATE article SET cluster_id = ? WHERE id = ?');

db.exec('BEGIN');
db.exec('UPDATE article SET cluster_id = NULL; DELETE FROM cluster;');
for (const c of clusters) {
  const m = c.members;
  const w = m.map(a => a.relevant * a.confidence);
  const wSum = w.reduce((s, x) => s + x, 0);

  // weighted median: first impact where cumulative weight reaches half
  const byImpact = m.map((a, i) => ({ x: a.impact, w: w[i] })).sort((p, q) => p.x - q.x);
  let acc = 0, impact = byImpact[0].x;
  for (const p of byImpact) { acc += p.w; if (acc >= wSum / 2) { impact = p.x; break; } }

  const rep = m.reduce((b, a, i) => (w[i] > b.w ? { a, w: w[i] } : b), { a: m[0], w: w[0] }).a;
  const relSum = m.reduce((s, a) => s + a.relevant, 0);

  const res = insert.run(
    Buffer.from(c.centroid.buffer), m[0].event_key, modeType(m), c.status,
    m[0].published_at, m[m.length - 1].published_at, c.resolved_at,
    m.length, new Set(m.map(a => a.source)).size, impact,
    JSON.stringify(Object.fromEntries(CATS.map(k => [k, Math.max(...m.map(a => a.categories[k]))]))),
    JSON.stringify([...new Set(m.flatMap(a => a.departments))]),
    LOCALITY_RANK[Math.min(...m.map(a => LOCALITY_RANK.indexOf(a.locality)))],
    m.every(a => a.is_forecast) ? 1 : 0,
    m.reduce((s, a) => s + a.confidence * a.relevant, 0) / relSum,
    rep.id);
  m.forEach(a => link.run(res.lastInsertRowid, a.id));
}
db.exec('COMMIT');

const sizes = clusters.map(c => c.members.length);
console.log(`articles: ${articles.length}, clusters: ${clusters.length} (singletons ${sizes.filter(s => s === 1).length}, max ${Math.max(...sizes)})`);
console.log(`joined: dup ${stats.dup}, story ${stats.story}; resolved: ${clusters.filter(c => c.status === 'resolved').length}`);
