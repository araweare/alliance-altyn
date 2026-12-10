// Formulas from README «Формулы». Pure functions: no db, no clock, no network.
export const HOUR = 3600e3;
export const DAY = 24 * HOUR;

export const CATS = ['econ', 'pol', 'soc', 'tech', 'nat'] as const;
export const W: Record<string, number> = { econ: 0.30, pol: 0.20, soc: 0.10, tech: 0.25, nat: 0.15 };
export const PROX: Record<string, number> = { jerooy: 1.0, talas: 0.9, kg: 0.7, world: 0.5 };
export const HALF_LIFE_D: Record<string, number> = {
  market: 2, incident: 5, weather_disaster: 5, community: 7, infrastructure: 7, technology: 14, regulation: 30, other: 7,
};
export const RESOLVED_HALF_LIFE_D = 1;
export const RESOLVED_LEVEL = 0.5; // a closed story loses half of its weight at once, the rest fades with the half-life above
export const STORY_HALF_LIFE_D = 2; // how fast older articles of a story lose their vote about its impact
export const LOCALITY_RANK = ['jerooy', 'talas', 'kg', 'world'];
export const DEPARTMENTS = ['mine', 'plant', 'energy', 'maintenance', 'geotech', 'construction', 'procurement', 'finance',
  'hr', 'safety', 'ecology', 'gr_pr', 'security', 'it', 'analytics', 'medical', 'camp', 'management'];

export const RELEVANT_MIN = 0.3;
export const BETA = 1.5;
// Impact is an ordinal scale (case, app. 2): −5 «can stop the work» is far more than five times −1 «concerns the industry».
// impact²/5: 1 → 0.2, 2 → 0.8, 3 → 1.8, 4 → 3.2, 5 → 5. Power 1 would be the linear formula: five small news = one accident.
export const SEVERITY_POWER = 2;
export const OVERLAP = 0.3; // weight of price news that repeat an indicator («золото обновило максимум» is already in gold)
export const DELTA_MIN = 0.05; // smaller ΔI are not stored

export type Article = {
  id: number; title: string; source: string; url: string; published_at: string; t: number; v: Float32Array | null;
  scored_by: 'llm' | 'fallback'; cluster_id: number | null;
  relevant: number; impact: number; categories: Record<string, number>; departments: string[];
  event_type: string; event_key: string; phase: string; locality: string; is_forecast: number; confidence: number;
  explanation: string;
};

export type Params = { K: number; lambda: number; beta: number; w_k: Record<string, number> };

/** Event keys are compared exactly after this. */
export const normKey = (k: string) => k.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();

const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

// --- cluster aggregate -------------------------------------------------------

export type Aggregate = {
  impact: number; categories: Record<string, number>; departments: string[]; event_type: string; locality: string;
  is_forecast: boolean; confidence: number; n_sources: number; repeatsIndicator: boolean; endAt: number | null; lastFactAt: number;
};

const PRICE = /цен|курс|подорож|подешев|дорожа|дешев|рекорд|максимум|минимум|рухн|обвал|унци|вырос|упал/;
const repeatsIndicator = (a: Article) => {
  const s = normKey(`${a.event_key} ${a.title}`);
  return a.event_type === 'market' && PRICE.test(s) && /золот|доллар|дизел|дизтоплив|солярк/.test(s);
};

// phase=end only closes the story: «перевал открыт» (+2) must not cancel «перевал закрыт» (−3) in the median
const factsOf = (m: Article[]) => m.filter(a => a.phase !== 'end');

/** How much an article says about its story: relevant · confidence, fading with the age of the article inside the story. */
const voice = (a: Article, latest: number) => a.relevant * a.confidence * 0.5 ** ((latest - a.t) / (STORY_HALF_LIFE_D * DAY));

/** Article shown in the feed: the strongest voice, so a story is titled by what is going on now. Ties — first. */
export function representative(m: Article[]): Article {
  const facts = factsOf(m);
  const told = facts.length ? facts : m;
  const latest = told[told.length - 1].t;
  return told.reduce((b, a) => (voice(a, latest) > voice(b, latest) ? a : b));
}

/** Cluster state from its articles in published_at order. Pass only articles known at the moment you compute. */
export function aggregate(m: Article[]): Aggregate {
  const facts = factsOf(m);
  const told = facts.length ? facts : m;
  // a story changes: «возможен сход лавин» a week ago must not outvote «сошла лавина, дорога закрыта» today
  const latest = told[told.length - 1].t;
  const w = facts.map(a => voice(a, latest));

  // weighted median: first impact where cumulative weight reaches half
  let impact = 0;
  if (facts.length) {
    const byImpact = facts.map((a, i) => ({ x: a.impact, w: w[i] })).sort((p, q) => p.x - q.x);
    const half = sum(w) / 2;
    let acc = 0;
    impact = byImpact[0].x;
    for (const p of byImpact) { acc += p.w; if (acc >= half) { impact = p.x; break; } }
  }

  const types = new Map<string, number>();
  told.forEach(a => types.set(a.event_type, (types.get(a.event_type) ?? 0) + 1));

  // an article about another event can look like a duplicate, so only the same event_key closes the story
  const key = normKey(m[0].event_key);
  const end = m.find(a => a.phase === 'end' && normKey(a.event_key) === key);
  const open = facts.filter(a => !end || a.t <= end.t);
  return {
    impact,
    categories: Object.fromEntries(CATS.map(k => [k, Math.max(0, ...facts.map(a => a.categories[k]))])),
    departments: [...new Set(told.flatMap(a => a.departments))],
    event_type: [...types].sort((p, q) => q[1] - p[1])[0][0], // ties: first seen
    locality: LOCALITY_RANK[Math.min(...told.map(a => LOCALITY_RANK.indexOf(a.locality)))],
    is_forecast: told.every(a => a.is_forecast),
    confidence: sum(told.map(a => a.confidence * a.relevant)) / sum(told.map(a => a.relevant)),
    n_sources: new Set(told.map(a => a.source)).size,
    repeatsIndicator: told.every(repeatsIndicator),
    endAt: end ? end.t : null,
    lastFactAt: open.length ? open[open.length - 1].t : m[m.length - 1].t,
  };
}

// --- cluster contribution ----------------------------------------------------

export function categoryWeight(categories: Record<string, number>): number {
  const total = sum(CATS.map(k => categories[k]));
  return total ? sum(CATS.map(k => W[k] * categories[k])) / total : 0;
}

export function decay(c: Aggregate, t: number): number {
  const half = HALF_LIFE_D[c.event_type] * DAY;
  if (c.endAt === null || t < c.endAt) return 0.5 ** ((t - c.lastFactAt) / half);
  // closed story starts from the level it had decayed to: closing never makes it heavier
  return RESOLVED_LEVEL * 0.5 ** ((c.endAt - c.lastFactAt) / half) * 0.5 ** ((t - c.endAt) / (RESOLVED_HALF_LIFE_D * DAY));
}

export const severity = (impact: number) => Math.sign(impact) * 5 * (Math.abs(impact) / 5) ** SEVERITY_POWER;

export const certainty = (c: Aggregate) => c.confidence * (c.is_forecast ? 0.6 : 1.0);

export function contribution(c: Aggregate, t: number): number {
  if (c.impact === 0) return 0;
  // distance matters for roads, weather and people. The world gold price and the laws of Kyrgyzstan reach the mine in full
  const direct = c.event_type === 'market' || (c.event_type === 'regulation' && c.locality !== 'world');
  const prox = direct ? 1.0 : PROX[c.locality];
  const cov = Math.min(1 + 0.2 * Math.log(c.n_sources), 1.5);
  const overlap = c.repeatsIndicator ? OVERLAP : 1;
  return severity(c.impact) * categoryWeight(c.categories) * prox * cov * certainty(c) * overlap * decay(c, t);
}

// --- indicators --------------------------------------------------------------

export type Threshold = { from: number | null; to: number | null; score: number };
export type Indicator = {
  id: number; name: string; title: string; source: string; kind: 'market' | 'threshold'; direction: 1 | -1 | null;
  thresholds: Threshold[] | null; weight: number; values: { t: number; v: number }[]; // sorted by t
};

export function valueAt(ind: Indicator, t: number) {
  let lo = 0, hi = ind.values.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (ind.values[mid].t <= t) lo = mid + 1; else hi = mid; }
  return lo ? ind.values[lo - 1] : undefined;
}

/** ind_i(t) with weight, before λ. 0 when there is not enough history. */
export function indicatorScore(ind: Indicator, t: number): number {
  const now = valueAt(ind, t);
  if (!now) return 0;
  if (ind.kind === 'threshold') {
    const step = ind.thresholds!.find(s => (s.from === null || now.v >= s.from) && (s.to === null || now.v < s.to));
    return (step?.score ?? 0) * ind.weight;
  }
  const before = valueAt(ind, t - 7 * DAY);
  if (!before) return 0;
  // σ is about daily returns: the server also stores a price every half an hour, so keep the last point of each day
  const days = new Map(ind.values.filter(x => x.t <= t && x.t > t - 90 * DAY).map(x => [Math.floor(x.t / DAY), x]));
  const window = [...days.values()];
  const returns = window.slice(1).map((x, i) => Math.log(x.v / window[i].v));
  if (returns.length < 20) return 0;
  const mean = sum(returns) / returns.length;
  const sigma = Math.sqrt(sum(returns.map(r => (r - mean) ** 2)) / (returns.length - 1)) * Math.sqrt(7);
  if (sigma === 0) return 0;
  const z = Math.log(now.v / before.v) / sigma;
  return Math.max(-5, Math.min(5, BETA * z)) * ind.direction! * ind.weight;
}

// --- index -------------------------------------------------------------------

export type Part = { type: 'cluster' | 'indicator'; id: number; contrib: number; departments: string[] };
export type Moment = { t: number; parts: Part[] };

export const index = (S: number, K: number) => 5 * Math.tanh(S / K);

/** Linear contributions of everything known at t. Indicators come with λ applied. */
export function partsAt(clusters: Map<number, Article[]>, indicators: Indicator[], lambda: number, t: number): Part[] {
  const parts: Part[] = [];
  for (const [id, all] of clusters) {
    // final cluster aggregates would leak the future, so rebuild from the prefix known at t
    const known = all.filter(a => a.t <= t);
    if (!known.length) continue;
    const c = aggregate(known);
    const contrib = contribution(c, t);
    if (contrib !== 0) parts.push({ type: 'cluster', id, contrib, departments: c.departments });
  }
  for (const ind of indicators) {
    const contrib = lambda * indicatorScore(ind, t);
    if (contrib !== 0) parts.push({ type: 'indicator', id: ind.id, contrib, departments: [] });
  }
  return parts;
}

export type Snapshot = { t: number; value: number; S: number; contributions: { part: Part; delta: number }[] };

/** I(t) and ΔI for the company, or for one department: the same formula over the clusters that touch it. */
export function snapshot({ t, parts }: Moment, K: number, department?: string): Snapshot {
  const own = department ? parts.filter(p => p.departments.includes(department)) : parts;
  const S = sum(own.map(p => p.contrib));
  const value = index(S, K);
  const contributions = own
    .map(part => ({ part, delta: value - index(S - part.contrib, K) }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  return { t, value, S, contributions };
}

export function byCluster(articles: Article[]): Map<number, Article[]> {
  const map = new Map<number, Article[]>();
  for (const a of articles) {
    if (a.cluster_id === null) continue;
    const list = map.get(a.cluster_id);
    if (list) list.push(a); else map.set(a.cluster_id, [a]);
  }
  return map;
}

/** Every full hour from `first` (by default the first clustered article) to `until`, plus `until` itself. */
export function replay(clusters: Map<number, Article[]>, indicators: Indicator[], lambda: number, until: number,
  first = Math.min(...[...clusters.values()].map(m => m[0].t))): Moment[] {
  const moments: Moment[] = [];
  for (let t = Math.ceil(first / HOUR) * HOUR; t < until; t += HOUR)
    moments.push({ t, parts: partsAt(clusters, indicators, lambda, t) });
  moments.push({ t: until, parts: partsAt(clusters, indicators, lambda, until) });
  return moments;
}
