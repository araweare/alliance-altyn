// How close our own model is to the LLM labels on days it has not seen. 5 blocks of days: train on four, predict the fifth.
// Days, not random articles: otherwise a reprint of the same news lands in both parts. Usage: node src/evaluate.ts [db]
import { CATS, RELEVANT_MIN } from './core.ts';
import { DATASET, loadArticles, openDb } from './db.ts';
import { label, train } from './model.ts';

const db = openDb(process.argv[2] ?? DATASET);
const all = loadArticles(db, "scored_by = 'llm' AND embedding IS NOT NULL");
const texts = new Map((db.prepare('SELECT id, text FROM article').all() as any[]).map(r => [r.id, r.text]));
const days = [...new Set(all.map(a => a.published_at.slice(0, 10)))].sort();
const block = (a: { published_at: string }) => Math.floor((days.indexOf(a.published_at.slice(0, 10)) * 5) / days.length);

const pairs = [0, 1, 2, 3, 4].flatMap(b => {
  const model = train(all.filter(a => block(a) !== b));
  return all.filter(a => block(a) === b).map(a => ({ a, p: label(model, { title: a.title, text: texts.get(a.id)!, v: a.v }) }));
});

const f1 = (tp: number, fp: number, fn: number) =>
  `precision ${(tp / (tp + fp)).toFixed(2)}, recall ${(tp / (tp + fn)).toFixed(2)}, F1 ${((2 * tp) / (2 * tp + fp + fn)).toFixed(2)}`;
const count = <T>(xs: T[], test: (x: T) => boolean) => xs.filter(test).length;
const isRel = (x: { relevant: number }) => x.relevant >= RELEVANT_MIN;

console.log(`articles ${pairs.length}, relevant by LLM ${count(pairs, x => isRel(x.a))}`);
console.log(`relevant: ${f1(count(pairs, x => isRel(x.a) && isRel(x.p)), count(pairs, x => !isRel(x.a) && isRel(x.p)), count(pairs, x => isRel(x.a) && !isRel(x.p)))}`);
const both = pairs.filter(x => isRel(x.a) && isRel(x.p));
const mae = (f: (x: (typeof both)[0]) => number) => (both.reduce((s, x) => s + f(x), 0) / both.length).toFixed(2);
console.log(`found by both: ${both.length}`);
console.log(`  impact MAE ${mae(x => Math.abs(x.a.impact - x.p.impact))}, within ±1: ${((100 * count(both, x => Math.abs(x.a.impact - x.p.impact) <= 1)) / both.length).toFixed(0)}%`);
console.log(`  opposite sign: ${count(both, x => x.a.impact * x.p.impact < 0)}`);
console.log(`  categories MAE ${CATS.map(k => `${k} ${mae(x => Math.abs(x.a.categories[k] - x.p.categories[k]))}`).join(', ')}`);
let tp = 0, fp = 0, fn = 0;
for (const { a, p } of both) {
  tp += count(p.departments, d => a.departments.includes(d));
  fp += count(p.departments, d => !a.departments.includes(d));
  fn += count(a.departments, d => !p.departments.includes(d));
}
console.log(`  departments: ${f1(tp, fp, fn)}`);
console.log(`  event_type accuracy ${(count(both, x => x.a.event_type === x.p.event_type) / both.length).toFixed(2)}, locality ${(count(both, x => x.a.locality === x.p.locality) / both.length).toFixed(2)}`);
