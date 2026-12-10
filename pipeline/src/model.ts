// Our own labeler: fills the same fields as the LLM, without any external service (scored_by = 'fallback').
// 1. Ridge regression on e5 embeddings, trained on the articles the LLM has labeled (teacher → student).
// 2. Topic rules shared with the site: they know strong events the dataset has almost no examples of (|impact| ≥ 3: 2 of 1362).
// Quality on unseen days: node src/evaluate.ts
import { analyzeByRules } from '../../frontend/src/shared/api/rules/assess.ts';
import { CATS, DEPARTMENTS, HALF_LIFE_D, LOCALITY_RANK, RELEVANT_MIN, normKey, type Article } from './core.ts';
import { dot } from './cluster.ts';

const EVENT_TYPES = Object.keys(HALF_LIFE_D);
const LAMBDA = 10;
const SCALE = 10; // embedding components are ~0.04: bring them to the scale of the intercept
const RELEVANT_WEIGHT = 6; // impact is learned mostly from the 13% of articles that concern the company
const CUT = 0.25; // raw score that separates relevant news best on unseen days; mapped to RELEVANT_MIN

type Fit = (v: Float32Array) => number[];

/** Closed-form weighted ridge for several targets: (XᵀWX + λI)β = XᵀWy by Cholesky. */
function ridge(xs: Float32Array[], ys: number[][], weight: (i: number) => number = () => 1): Fit {
  const d = xs[0].length, p = d + 1;
  const mean = new Float64Array(d);
  for (const x of xs) for (let k = 0; k < d; k++) mean[k] += x[k] / xs.length;
  const L = Array.from({ length: p }, () => new Float64Array(p));
  const B = ys[0].map(() => new Float64Array(p));
  const row = new Float64Array(p);
  xs.forEach((x, i) => {
    for (let k = 0; k < d; k++) row[k] = (x[k] - mean[k]) * SCALE;
    row[d] = 1;
    const w = weight(i);
    for (let r = 0; r < p; r++) {
      const xr = row[r] * w, l = L[r];
      for (let c = 0; c <= r; c++) l[c] += xr * row[c];
      ys[i].forEach((y, j) => { B[j][r] += xr * y; });
    }
  });
  for (let k = 0; k < d; k++) L[k][k] += LAMBDA;
  for (let i = 0; i < p; i++)
    for (let j = 0; j <= i; j++) {
      let s = L[i][j];
      for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
      L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j];
    }
  const betas = B.map(b => {
    for (let i = 0; i < p; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= L[i][k] * b[k]; b[i] = s / L[i][i]; }
    for (let i = p - 1; i >= 0; i--) { let s = b[i]; for (let k = i + 1; k < p; k++) s -= L[k][i] * b[k]; b[i] = s / L[i][i]; }
    return b;
  });
  return v => betas.map(b => { let s = b[d]; for (let k = 0; k < d; k++) s += b[k] * (v[k] - mean[k]) * SCALE; return s; });
}

export type Model = { fit: Fit; impact: Fit; teachers: Article[]; keys: string[] };

/** ~1 s on 1400 articles, so it is trained at start and never stored. */
export function train(labeled: Article[]): Model {
  const teachers = labeled.filter(a => a.v && a.scored_by === 'llm');
  const xs = teachers.map(a => a.v!);
  return {
    fit: ridge(xs, teachers.map(a => [
      a.relevant,
      ...CATS.map(k => a.categories[k]),
      ...DEPARTMENTS.map(d => (a.departments.includes(d) ? 1 : 0)),
      ...EVENT_TYPES.map(e => (a.event_type === e ? 1 : 0)),
      ...LOCALITY_RANK.map(l => (a.locality === l ? 1 : 0)),
    ])),
    impact: ridge(xs, teachers.map(a => [a.impact]), i => (teachers[i].relevant >= RELEVANT_MIN ? RELEVANT_WEIGHT : 1)),
    teachers: teachers.filter(a => a.relevant >= RELEVANT_MIN),
    keys: [...new Set(labeled.filter(a => a.relevant >= RELEVANT_MIN).map(a => a.event_key))],
  };
}

const argmax = (xs: number[]) => xs.indexOf(Math.max(...xs));
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const round2 = (x: number) => Math.round(x * 100) / 100;
/** Round half-strength opinions away from zero a bit: regression shrinks everything to the mean. */
const toImpact = (x: number) => Math.sign(x) * Math.floor(Math.abs(x) + 0.6);

const FRONT_DEPARTMENT: Record<string, string> = { assets: 'maintenance', 'gr-pr': 'gr_pr' };
const FRONT_CATEGORY: Record<string, string> = { econ: 'economic', pol: 'political', soc: 'social', tech: 'technological', nat: 'natural' };
const TYPE_BY_CATEGORY: Record<string, string> = {
  economic: 'market', political: 'regulation', social: 'community', technological: 'infrastructure', natural: 'weather_disaster',
};
const TYPE_BY_TOPIC: Record<string, string> = {
  tax: 'regulation', 'mining-tax': 'regulation', 'import-rules': 'regulation', 'power-price': 'regulation', accident: 'incident', 'company-output': 'incident',
  theft: 'incident', cyber: 'incident', epidemic: 'incident', technology: 'technology', 'fuel-supply': 'infrastructure',
};
const typeOf = (topic?: { id: string; category: string }) =>
  topic ? TYPE_BY_TOPIC[topic.id] ?? TYPE_BY_CATEGORY[topic.category] : 'other';

const words = (...stems: string[]) => new RegExp(`(?<![\\p{L}\\d])(?:${stems.join('|').replaceAll('*', '\\p{L}*')})(?![\\p{L}\\d])`, 'iu');
const ENDED = words('открыт', 'открыта', 'открыто', 'открыли', 'открылс*', 'возобнов*', 'восстановил*', 'восстановлен*', 'сняли', 'снят', 'снята', 'сняты',
  'снято', 'отменил*', 'отменен*', 'отменён*', 'завершен*', 'завершил*', 'устранил*', 'устранен*');
const STARTED = words('закрыт*', 'закрыл*', 'перекры*', 'объявил*', 'объявлен*', 'произош*', 'сошл*', 'сошел', 'остановил*', 'остановлен*', 'ввел*', 'введен*', 'начал*');
const FORECAST = words('прогноз*', 'ожида*', 'планиру*', 'может', 'могут', 'законопроект*', 'предлага*', 'предлож*', 'намерен*', 'хотят',
  'возможн*', 'угроз*', 'вероятн*', 'обсужда*');
const COMPANY = words('джеру*', 'жеру*', 'альянс алтын', 'alliance altyn');
// Passes on the road to the mine are named in headlines without the word «перевал»
const PASSES: [RegExp, string][] = [[words('тоо-ашуу', 'төө-ашуу'), 'перевал Тоо-Ашуу'], [words('өтмөк*', 'отмок*', 'утмек*'), 'перевал Отмок']];

const stem = (w: string) => (w.length > 5 ? w.slice(0, -2) : w.length > 4 ? w.slice(0, -1) : w);

/** A known story is the one whose every key word is in the headline; otherwise the headline itself is a new key. */
function eventKey(title: string, keys: string[]): { key: string; known: boolean } {
  const pass = PASSES.find(([re]) => re.test(title));
  if (pass) return { key: pass[1], known: keys.some(k => normKey(k) === normKey(pass[1])) };
  const headline = ` ${normKey(title).replace(/[^\p{L}\d-]+/gu, ' ')}`;
  const known = keys
    .filter(k => normKey(k).split(' ').every(w => headline.includes(` ${stem(w)}`)))
    .sort((a, b) => b.length - a.length)[0];
  return known ? { key: known, known: true } : { key: title.trim().replace(/[.!?…]+$/, '').slice(0, 90), known: false };
}

export type Labels = Pick<Article, 'relevant' | 'impact' | 'categories' | 'departments' | 'event_type' | 'event_key' | 'phase' |
  'locality' | 'is_forecast' | 'confidence' | 'explanation' | 'scored_by'>;

/** Label one article. Without an embedding (model is not downloaded) the rules work alone. */
export function label(model: Model, a: { title: string; text: string; v: Float32Array | null }): Labels {
  const { place, isNoise, findings } = analyzeByRules(a);
  const main = findings[0];
  const all = `${a.title} ${a.text}`;
  const isCompany = COMPANY.test(all);

  const y = a.v ? model.fit(a.v) : null;
  const at = (from: number, n: number) => (y ? y.slice(from, from + n) : Array<number>(n).fill(0));
  const cats = at(1, CATS.length), deps = at(1 + CATS.length, DEPARTMENTS.length);
  const types = at(1 + CATS.length + DEPARTMENTS.length, EVENT_TYPES.length);
  const places = at(1 + CATS.length + DEPARTMENTS.length + EVENT_TYPES.length, LOCALITY_RANK.length);

  // strong = the rules are sure: the headline names a heavy event, or an event at the mine or on the road to it
  const strong = main?.inTitle && main.impact !== 0 && (place === 'local' || Math.abs(main.impact) >= 3);
  let relevant = y ? (y[0] + (main ? 0.05 : 0)) * (RELEVANT_MIN / CUT) : main ? 0.5 : 0.1;
  if (strong) relevant = Math.max(relevant, 0.5 + 0.1 * Math.abs(main.impact));
  if (main?.inTitle && Math.abs(main.impact) >= 2) relevant = Math.max(relevant, y ? Math.min(1, (y[0] + 0.15) * (RELEVANT_MIN / CUT)) : 0.5);
  if (isCompany && main) relevant = Math.max(relevant, 0.9);
  if (isNoise && !isCompany) relevant = Math.min(relevant, 0.1);
  relevant = round2(clamp(relevant, 0, 1));

  const { key, known } = eventKey(a.title, model.keys);
  const phase = known && ENDED.test(a.title) ? 'end' : STARTED.test(a.title) ? 'start' : 'update';
  const locality = isCompany ? 'jerooy' : place === 'local' ? 'talas' : place === 'foreign' ? 'world'
    : place === 'unknown' && y ? LOCALITY_RANK[argmax(places)] : 'kg';
  const event_type = strong || !y ? typeOf(main?.topic) : EVENT_TYPES[argmax(types)];
  const base = { event_type, event_key: key, phase, locality, is_forecast: FORECAST.test(a.title) ? 1 : 0, scored_by: 'fallback' as const };
  const empty = Object.fromEntries(CATS.map(k => [k, 0]));

  if (relevant < RELEVANT_MIN)
    return { ...base, relevant, impact: 0, categories: empty, departments: [], confidence: isNoise ? 0.8 : 0.6, explanation: 'Не касается компании.' };

  const guess = a.v ? model.impact(a.v)[0] : 0;
  const impact = clamp(strong || !a.v ? main?.impact ?? 0 : toImpact(((main?.impact ?? 0) + guess) / 2), -5, 5);

  const categories = Object.fromEntries(CATS.map((k, i) => {
    const byRules = Math.max(0, ...findings.filter(f => Math.sign(f.impact) === Math.sign(impact) || !impact).map(f =>
      f.topic.category === FRONT_CATEGORY[k] ? Math.abs(f.impact) + 1 : f.topic.also === FRONT_CATEGORY[k] ? Math.abs(f.impact) : 0));
    return [k, clamp(Math.max(strong || !y ? byRules : Math.min(byRules, Math.abs(impact) + 2), Math.round(cats[i])), 0, 5)];
  }));
  if (impact !== 0 && CATS.every(k => !categories[k])) categories[CATS[argmax(cats)]] = Math.abs(impact) + 1;

  const named = new Set(findings.flatMap(f => f.topic.departments).map(d => FRONT_DEPARTMENT[d] ?? d));
  const ruled = new Set(main?.inTitle || !y ? main?.topic.departments.map(d => FRONT_DEPARTMENT[d] ?? d) : []);
  let departments = DEPARTMENTS.filter((d, i) => ruled.has(d) || deps[i] + (named.has(d) ? 0.1 : 0) >= 0.2);
  if (!departments.length) departments = DEPARTMENTS.filter(d => main?.topic.departments.some(x => (FRONT_DEPARTMENT[x] ?? x) === d));

  const agree = main && Math.sign(main.impact) === Math.sign(guess) && main.impact !== 0;
  const confidence = strong ? 0.8 : agree ? 0.75 : main ? 0.6 : 0.5;
  return { ...base, relevant, impact, categories, departments, confidence, explanation: explain(model, a.v, impact, findings) };
}

function explain(model: Model, v: Float32Array | null, impact: number, findings: ReturnType<typeof analyzeByRules>['findings']) {
  const reasons = [...new Set(findings.filter(f => Math.sign(f.impact) === Math.sign(impact)).map(f => f.reason))].slice(0, 2);
  if (reasons.length) { const s = reasons.join('; '); return `${s[0].toUpperCase()}${s.slice(1)}.`; }
  if (!v) return 'Правила не нашли в новости тем, связанных с работой компании.';
  const near = model.teachers.filter(t => Math.sign(t.impact) === Math.sign(impact)).map(t => ({ t, s: dot(t.v!, v) })).sort((p, q) => q.s - p.s)[0];
  return near ? `Похожа на оценённую новость «${near.t.title}». ${near.t.explanation}` : 'Касается отрасли, заметного влияния на компанию нет.';
}
