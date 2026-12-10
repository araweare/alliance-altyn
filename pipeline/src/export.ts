// Static snapshot for the published site, which has no api server: the same views as the server, written to one JSON.
// Usage: node src/export.ts [db]
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DEPARTMENTS } from './core.ts';
import { DATASET, openDb } from './db.ts';
import { loadState } from './state.ts';
import { departmentsView, eventsView, indexView, indicatorsView, pipelineView, recommendationsView, toSite } from './view.ts';

const OUT = fileURLToPath(new URL('../../frontend/src/shared/api/snapshot/data.json', import.meta.url));
const DEPARTMENT_STEP_H = 3; // company history is hourly, departments are thinner to keep the file small

const s = loadState(openDb(process.argv[2] ?? DATASET));

function index(department?: string) {
  const view = indexView(s, '30d', department);
  const last = view.history.length - 1;
  const history = view.history
    .filter((_, i) => !department || i === last || (last - i) % DEPARTMENT_STEP_H === 0)
    .map(p => [Date.parse(p.at), p.value, p.positive, p.negative]);
  return { ...view, history };
}

const data = {
  at: new Date(s.until).toISOString(),
  K: s.params.K,
  index: { company: index(), ...Object.fromEntries(DEPARTMENTS.map(d => [toSite(d), index(d)])) },
  departments: departmentsView(s),
  events: eventsView(s, { period: '30d' }),
  indicators: indicatorsView(s),
  recommendations: recommendationsView(s),
  pipeline: pipelineView(s, { model: 'ready', errors: {}, fetchedAt: {} }),
};
writeFileSync(OUT, JSON.stringify(data) + '\n');
console.log(`snapshot at ${data.at}: index ${data.index.company.value}, events ${data.events.length}, ${(JSON.stringify(data).length / 1024).toFixed(0)} KB`);
