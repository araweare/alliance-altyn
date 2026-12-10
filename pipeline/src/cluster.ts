// Rebuild clusters from scratch: articles with relevant >= 0.3 in published_at order, rules from README "Дедупликация".
// Usage: node src/cluster.ts [db]
import type { DatabaseSync } from 'node:sqlite';
import { RELEVANT_MIN, aggregate, normKey, representative, type Article } from './core.ts';
import { DATASET, loadArticles, openDb, toBlob, transaction } from './db.ts';

// e5 cosines are compressed (p50 0.79, p99 0.87): 0.85 merges unrelated news. 0.88..0.92 "same event_type" zone
// was tried and dropped: a topic centroid (energy, currency) pulls in every news of that topic.
const DUP_COS = 0.92;
const DUP_WINDOW_MS = 72 * 3600e3;
const STORY_WINDOW_MS = 30 * 24 * 3600e3;

type Cluster = {
  key: string; status: 'open' | 'resolved'; resolved_at: string | null; centroid: Float32Array | null;
  vectors: number; members: Article[]; first: number; last: number;
};

// A digest retells news that are already in the dataset: counting it doubles their weight, and its phase/key belong
// to one random topic of the day (the 28.11 digest about the pass closed the "дефицит электроэнергии" story).
const DIGEST = /^(вечерний дайджест|неделя-24|сегодня в бишкеке)/i;
export const isDigest = (title: string) => DIGEST.test(title.trim());

export const dot = (a: Float32Array, b: Float32Array) => {
  let s = 0;
  for (let k = 0; k < a.length; k++) s += a[k] * b[k];
  return s;
};

export function buildClusters(articles: Article[]) {
  const clusters: Cluster[] = [];
  const joined = new Map<number, 'duplicate' | 'story' | 'new'>();

  for (const a of articles) {
    // Exact match after normalization: key embeddings were checked and glue different stories
    // ("перевал Талдык" ~ "перевал Тоо-Ашуу" 0.94), so no fuzzy match.
    const key = normKey(a.event_key);
    let best: Cluster | undefined, bestCos = -1, rule: 'duplicate' | 'story' = 'duplicate';
    for (const c of clusters) {
      // phase=start after resolved opens a new cluster (pass closed again)
      if (c.status === 'resolved' && a.phase === 'start') continue;
      // window from first_seen: from last_seen, daily series (digests, rates) chain into one cluster forever
      if (!a.v || !c.centroid || a.t - c.first >= DUP_WINDOW_MS) continue;
      const cos = dot(a.v, c.centroid);
      if (cos >= DUP_COS && cos > bestCos) { best = c; bestCos = cos; }
    }
    if (!best) {
      // story continuation: latest open cluster with the same key
      for (const c of clusters)
        if (c.status === 'open' && c.key === key && a.t - c.last < STORY_WINDOW_MS && (!best || c.last > best.last)) best = c;
      if (best) rule = 'story';
    }
    if (best) {
      if (a.v && best.centroid) {
        const n = best.vectors;
        const total = best.centroid.map((x, k) => x * n + a.v![k]);
        const norm = Math.hypot(...total);
        best.centroid = total.map(x => x / norm);
      } else best.centroid ??= a.v;
      if (a.v) best.vectors++;
      best.members.push(a);
      best.last = Math.max(best.last, a.t);
      joined.set(a.id, rule);
    } else {
      best = { key, status: 'open', resolved_at: null, centroid: a.v, vectors: a.v ? 1 : 0, members: [a], first: a.t, last: a.t };
      clusters.push(best);
      joined.set(a.id, 'new');
    }
    // an article about another event can look like a duplicate, so only the same event_key closes the story
    if (a.phase === 'end' && best.key === key && best.status === 'open') { best.status = 'resolved'; best.resolved_at = a.published_at; }
  }
  return { clusters, joined };
}

/** Recluster the whole db. Cluster id = id of its first article, so ids survive a rebuild. */
export function recluster(db: DatabaseSync) {
  const articles = loadArticles(db, `relevant >= ${RELEVANT_MIN}`).filter(a => !isDigest(a.title));
  const { clusters, joined } = buildClusters(articles);

  const insert = db.prepare(`INSERT INTO cluster (id, centroid, event_key, event_type, status, first_seen, last_seen, resolved_at,
    n_articles, n_sources, impact, categories, departments, locality, is_forecast, confidence, representative_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const link = db.prepare('UPDATE article SET cluster_id = ? WHERE id = ?');
  transaction(db, () => {
    db.exec('UPDATE article SET cluster_id = NULL; DELETE FROM cluster;');
    for (const c of clusters) {
      const m = c.members;
      const id = m[0].id;
      const g = aggregate(m);
      insert.run(id, c.centroid ? toBlob(c.centroid) : null, m[0].event_key, g.event_type, c.status,
        m[0].published_at, m[m.length - 1].published_at, c.resolved_at, m.length, g.n_sources, g.impact,
        JSON.stringify(g.categories), JSON.stringify(g.departments), g.locality, g.is_forecast ? 1 : 0, g.confidence,
        representative(m).id);
      for (const a of m) { a.cluster_id = id; link.run(id, a.id); }
    }
  });
  return { articles, clusters, joined };
}

if (import.meta.main) {
  const { articles, clusters, joined } = recluster(openDb(process.argv[2] ?? DATASET));
  const sizes = clusters.map(c => c.members.length);
  console.log(`articles: ${articles.length}, clusters: ${clusters.length} (singletons ${sizes.filter(s => s === 1).length}, max ${Math.max(...sizes)})`);
  const count = (rule: string) => [...joined.values()].filter(j => j === rule).length;
  console.log(`joined: dup ${count('duplicate')}, story ${count('story')}; resolved: ${clusters.filter(c => c.status === 'resolved').length}`);
}
