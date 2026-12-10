// State → the site contract (frontend/src/shared/api/contract.ts). Used by the api server and by the static export.
import type {
  ArticleRef, AssessFlow, DepartmentId, DepartmentIndex, EventScope, ExternalIndicator, ImpactIndexSnapshot, ImpactScore, IndexLevel,
  NewsEvent, Period, PipelineStatus, Recommendation, RiskCategory, RiskLevel,
} from '../../frontend/src/shared/api/contract.ts';
import { adviceFor } from './advice.ts';
import { DAY, DEPARTMENTS, aggregate, certainty, decay, indicatorScore, representative, snapshot, valueAt, type Article, type Snapshot } from './core.ts';
import { momentAt, snapshotNow, withoutArticle, type State } from './state.ts';

const PERIOD: Record<Period, number> = { '7d': 7 * DAY, '30d': 30 * DAY };
const RISKS: Record<RiskCategory, string> = { economic: 'econ', political: 'pol', social: 'soc', technological: 'tech', natural: 'nat' };
const SCOPE: Record<string, EventScope> = { jerooy: 'local', talas: 'local', kg: 'national', world: 'global' };

// The site was built with its own codes for two departments
const TO_SITE: Record<string, DepartmentId> = { maintenance: 'assets', gr_pr: 'gr-pr' };
export const toSite = (d: string) => TO_SITE[d] ?? (d as DepartmentId);
export const fromSite = (d?: string | null) => (d ? DEPARTMENTS.find(x => toSite(x) === d) : undefined);

const iso = (t: number) => new Date(t).toISOString();
const round = (x: number) => Math.round(x * 100) / 100 + 0; // + 0 turns −0 into 0
const eventId = (cluster: number) => `c${cluster}`;

export function levelOf(value: number): IndexLevel {
  return value >= 1 ? 'favorable' : value > -1 ? 'calm' : value > -2.5 ? 'attention' : 'reaction';
}

const indicatorName = (s: State, id: number) => s.indicators.find(i => i.id === id)!.name;
const sides = (s: Snapshot) => ({
  positive: round(s.contributions.reduce((sum, c) => sum + Math.max(0, c.delta), 0)),
  negative: round(s.contributions.reduce((sum, c) => sum + Math.min(0, c.delta), 0)),
});

// --- index -------------------------------------------------------------------

export function indexView(s: State, period: Period, department?: string): ImpactIndexSnapshot {
  const { K } = s.params;
  const now = snapshotNow(s, department);
  const ago = (ms: number) => snapshot(momentAt(s, s.until - ms), K, department).value;
  return {
    at: iso(s.until),
    value: round(now.value),
    level: levelOf(now.value),
    change24h: round(now.value - ago(DAY)),
    change7d: round(now.value - ago(7 * DAY)),
    history: s.moments.filter(m => m.t >= s.until - PERIOD[period]).map(m => {
      const point = snapshot(m, K, department);
      return { at: iso(m.t), value: round(point.value), ...sides(point) };
    }),
    contributions: now.contributions.filter(c => Math.abs(c.delta) >= 0.01).map(({ part, delta }) => part.type === 'cluster'
      ? { kind: 'event' as const, refId: eventId(part.id), label: representative(s.clusters.get(part.id)!).title, delta: round(delta), articles: s.clusters.get(part.id)!.length }
      : { kind: 'indicator' as const, refId: indicatorName(s, part.id), label: INDICATOR[indicatorName(s, part.id)].name, delta: round(delta) }),
  };
}

export function departmentsView(s: State): DepartmentIndex[] {
  return DEPARTMENTS.map(d => {
    const now = snapshotNow(s, d);
    const day = snapshot(momentAt(s, s.until - DAY), s.params.K, d);
    const top = now.contributions[0];
    return {
      department: toSite(d), value: round(now.value), change24h: round(now.value - day.value), events: now.contributions.length, ...sides(now),
      ...(top && { top: { refId: eventId(top.part.id), label: representative(s.clusters.get(top.part.id)!).title, delta: round(top.delta) } }),
    };
  });
}

// --- events ------------------------------------------------------------------

/** Markdown from the parser → plain text for a card. */
function plain(text: string, limit = 600) {
  const clean = text.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_#>`|]+/g, ' ').replace(/\s+/g, ' ').trim();
  return clean.length <= limit ? clean : `${clean.slice(0, limit).replace(/\s+\S*$/, '')}…`;
}

const textOf = (s: State, id: number) => (s.db.prepare('SELECT text FROM article WHERE id = ?').get(id) as { text: string }).text;
const isManual = (a: Article) => a.url.startsWith('manual:');
const link = (a: Article): ArticleRef => ({ title: a.title, source: a.source, ...(!isManual(a) && { url: a.url }), publishedAt: a.published_at });

function toEvent(s: State, id: string, a: Article, g: Pick<ReturnType<typeof aggregate>, 'impact' | 'categories' | 'departments' | 'locality' | 'confidence'>, members: Article[]): NewsEvent {
  const impact = g.impact as ImpactScore;
  return {
    id, title: a.title, text: plain(textOf(s, a.id)), source: { name: a.source, ...(!isManual(a) && { url: a.url }) }, publishedAt: a.published_at,
    scope: SCOPE[g.locality], tone: impact > 0 ? 'positive' : impact < 0 ? 'negative' : 'neutral',
    risks: Object.fromEntries(Object.entries(RISKS).map(([k, c]) => [k, g.categories[c]])) as Record<RiskCategory, RiskLevel>,
    impact, explanation: a.explanation, departments: g.departments.map(toSite),
    assessment: { methods: a.scored_by === 'llm' ? ['llm'] : a.v ? ['classifier', 'rules'] : ['rules'], confidence: round(g.confidence) },
    ...(members.length > 1 && { articles: members.toReversed().map(link) }),
  };
}

const clusterEvent = (s: State, id: number) => {
  const m = s.clusters.get(id)!;
  return toEvent(s, eventId(id), representative(m), aggregate(m), m);
};

/** Feed order from README «Лента»: |impact| · conf · decay. */
export function eventsView(s: State, q: { period: Period; category?: RiskCategory; department?: string }): NewsEvent[] {
  return [...s.clusters].map(([id, m]) => ({ id, g: aggregate(m), last: m[m.length - 1].t }))
    .filter(c => c.last >= s.until - PERIOD[q.period])
    .filter(c => !q.department || c.g.departments.includes(q.department))
    .filter(c => !q.category || c.g.categories[RISKS[q.category]] > 0)
    .map(c => ({ ...c, rank: Math.abs(c.g.impact) * certainty(c.g) * decay(c.g, s.until) }))
    .sort((a, b) => b.rank - a.rank || b.last - a.last)
    .map(c => clusterEvent(s, c.id));
}

/** c<id> is a cluster, a<id> is a single article (for example, one that does not concern the company). */
export function eventView(s: State, id: string): NewsEvent | undefined {
  const n = Number(id.slice(1));
  if (id[0] === 'c') return s.clusters.has(n) ? clusterEvent(s, n) : undefined;
  const a = s.articles.get(n);
  return id[0] === 'a' && a ? toEvent(s, id, a, a, [a]) : undefined;
}

// --- indicators --------------------------------------------------------------

const INDICATOR: Record<string, { name: string; unit: string; departments: string[] }> = {
  gold: { name: 'Золото, мировая цена', unit: '$/унц.', departments: ['finance', 'management'] },
  usd_kgs: { name: 'Доллар, курс НБКР', unit: 'сом', departments: ['finance', 'procurement'] },
  diesel: { name: 'Дизель, биржевая цена', unit: '$/галлон', departments: ['procurement', 'mine', 'energy'] },
  pass_snow: { name: 'Свежий снег на перевалах за 72 часа', unit: 'см', departments: ['procurement', 'camp', 'safety'] },
};

export function indicatorsView(s: State): ExternalIndicator[] {
  const deltas = new Map(snapshotNow(s).contributions.filter(c => c.part.type === 'indicator').map(c => [c.part.id, c.delta]));
  return s.indicators.filter(i => i.values.length).map(i => {
    const now = valueAt(i, s.until) ?? i.values[0];
    const days = Array.from({ length: 31 }, (_, k) => s.until - (30 - k) * DAY);
    const meta = INDICATOR[i.name];
    return {
      id: i.name, name: meta.name, unit: meta.unit, value: round(now.v), previousValue: round((valueAt(i, s.until - 7 * DAY) ?? now).v),
      updatedAt: iso(now.t), contribution: round(deltas.get(i.id) ?? 0), departments: meta.departments.map(toSite), source: i.source,
      history: days.flatMap(t => { const p = valueAt(i, t); return p ? [{ at: iso(t), value: round(p.v) }] : []; }),
    };
  });
}

// --- advice ------------------------------------------------------------------

const ADVICE_LIFE: Record<Recommendation['urgency'], number> = { now: DAY, today: 2 * DAY, week: 8 * DAY };
const RULES_LIFE = 14 * DAY; // laws and agreements stay in force, there is more time to act on them
const URGENCY = { now: 0, today: 1, week: 2 };

export function recommendationsView(s: State, department?: string): Recommendation[] {
  const byTitle = new Map<string, Recommendation>();
  // strongest first: the rationale of merged advice comes from the heaviest event
  for (const { part } of snapshotNow(s).contributions) {
    if (part.type !== 'cluster') continue;
    const m = s.clusters.get(part.id)!;
    const g = aggregate(m), a = representative(m);
    if (g.endAt !== null || Math.abs(g.impact) < 1) continue;
    const action = adviceFor({ title: a.title, text: textOf(s, a.id), impact: g.impact, event_type: g.event_type, locality: g.locality });
    if (!action) continue;
    const last = m[m.length - 1].t;
    const validUntil = last + (g.event_type === 'regulation' && action.urgency === 'week' ? RULES_LIFE : ADVICE_LIFE[action.urgency]);
    if (validUntil < s.until) continue;
    const same = byTitle.get(action.title);
    if (same) {
      same.eventIds.push(eventId(part.id));
      if (URGENCY[action.urgency] < URGENCY[same.urgency]) same.urgency = action.urgency;
      continue;
    }
    byTitle.set(action.title, {
      id: `r${part.id}`, ...action, rationale: a.explanation, eventIds: [eventId(part.id)],
      createdAt: iso(last), validUntil: iso(validUntil), generatedBy: 'rules', confidence: round(g.confidence),
    });
  }
  return [...byTitle.values()]
    .filter(r => !department || r.departments.includes(toSite(department)))
    .sort((a, b) => URGENCY[a.urgency] - URGENCY[b.urgency]);
}

// --- pipeline ----------------------------------------------------------------

export type Health = { model: PipelineStatus['model']; errors: Record<string, string>; fetchedAt: Record<string, number> };

export function pipelineView(s: State, health: Health): PipelineStatus {
  const day = [...s.articles.values()].filter(a => a.t > s.until - DAY);
  const relevant = day.filter(a => a.cluster_id !== null).length;
  const last = (name: string) => Math.max(0, ...[...s.articles.values()].filter(a => a.source === name).map(a => a.t));
  const news = ['24.kg', 'economist.kg'].map(name => ({
    id: name, name, kind: 'news' as const, status: health.errors[name] ? ('down' as const) : ('ok' as const),
    lastFetchAt: iso(health.fetchedAt[name] ?? last(name)), itemsToday: day.filter(a => a.source === name).length,
  }));
  const numbers = s.indicators.filter(i => i.values.length).map(i => ({
    id: i.name, name: `${i.source}: ${INDICATOR[i.name].name}`, kind: i.name === 'pass_snow' ? ('weather' as const) : ('indicator' as const),
    status: health.errors[i.name] ? ('delayed' as const) : ('ok' as const),
    lastFetchAt: iso(health.fetchedAt[i.name] ?? valueAt(i, s.until)!.t), itemsToday: i.values.filter(v => v.t > s.until - DAY && v.t <= s.until).length,
  }));
  return {
    at: iso(s.until), collected: day.length, relevant, assessed: day.length, recommendations: recommendationsView(s).length,
    llmAvailable: false, model: health.model, sources: [...news, ...numbers],
  };
}

// --- «новость на вход» -------------------------------------------------------

/** What the article did to the index: the same moment with and without it. */
export function flowView(s: State, id: number, joined: 'duplicate' | 'story' | 'new' | null): AssessFlow {
  const a = s.articles.get(id)!;
  const { K } = s.params;
  const before = withoutArticle(s, id);
  const now = s.moments[s.moments.length - 1];
  const members = a.cluster_id === null ? [] : s.clusters.get(a.cluster_id)!;
  const pair = (d?: string) => ({ before: round(snapshot(before, K, d).value), after: round(snapshot(now, K, d).value) });
  return {
    articleId: id, relevant: a.relevant, ageDays: Math.max(0, Math.floor((s.until - a.t) / DAY)), index: pair(),
    departments: DEPARTMENTS.map(d => ({ department: toSite(d), ...pair(d) })).filter(d => d.before !== d.after)
      .sort((x, y) => Math.abs(y.after - y.before) - Math.abs(x.after - x.before)),
    ...(members.length && joined && {
      cluster: { id: eventId(a.cluster_id!), joined, articles: members.length, isClosed: aggregate(members).endAt !== null,
        ...(members.length > 1 && { title: representative(members.filter(m => m.id !== id)).title }) },
    }),
  };
}
