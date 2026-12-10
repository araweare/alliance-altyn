// Pick λ and K from history (README «Индекс») and freeze them in params.json.
// A separate step on purpose: if K is refit on every run, each new article rewrites the past of the index.
// Usage: node src/calibrate.ts [db]
import { writeFileSync } from 'node:fs';
import { BETA, W, byCluster, replay, type Moment } from './core.ts';
import { DATASET, loadArticles, openDb } from './db.ts';
import { loadIndicators } from './indicators.ts';
import { PARAMS_FILE } from './params.ts';

const I_MEDIAN = 1.5; // target median |I| ("обычная неделя")
const INDICATOR_SHARE = 0.4; // share of indicators in Σ|contributions|

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const total = (m: Moment, type: string) => m.parts.filter(p => p.type === type).reduce((s, p) => s + Math.abs(p.contrib), 0);

const db = openDb(process.argv[2] ?? DATASET);
const articles = loadArticles(db, "cluster_id IS NOT NULL AND scored_by = 'llm'");
const moments = replay(byCluster(articles), loadIndicators(db), 1, articles[articles.length - 1].t);

const news = median(moments.map(m => total(m, 'cluster')));
const ind = median(moments.map(m => total(m, 'indicator')));
const lambda = ind ? (INDICATOR_SHARE / (1 - INDICATOR_SHARE)) * (news / ind) : 0;
// K from news only: news and indicators often pull in opposite directions (gold up, power deficit), the net |S| gets close
// to zero and K with it, and the index saturates on any event. Departments use the same K and have no indicators.
const S = moments.map(m => m.parts.reduce((s, p) => s + (p.type === 'cluster' ? p.contrib : 0), 0));
const K = median(S.map(Math.abs)) / Math.atanh(I_MEDIAN / 5);

const round = (x: number) => Number(x.toFixed(3));
const params = {
  K: round(K), lambda: round(lambda), beta: BETA, w_k: W,
  history: { from: articles[0].published_at, to: articles[articles.length - 1].published_at, hours: moments.length },
};
writeFileSync(PARAMS_FILE, JSON.stringify(params, null, 2) + '\n');
console.log(`median Σ|news| ${news.toFixed(3)}, median Σ|indicators| ${ind.toFixed(3)} → λ ${params.lambda}, K ${params.K}`);
