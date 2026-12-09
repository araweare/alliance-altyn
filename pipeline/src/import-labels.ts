// Import LLM labels (JSONL, one article per line) into article. Invalid rows are reported, not written.
// Usage: node src/import-labels.ts <dir-with-jsonl> [db]
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIR = process.argv[2];
const DB = process.argv[3] ?? '../news.db';
if (!DIR) throw new Error('usage: import-labels.ts <dir> [db]');

const CATS = ['econ', 'pol', 'soc', 'tech', 'nat'];
const DEPTS = new Set(['mine', 'plant', 'energy', 'maintenance', 'geotech', 'construction', 'procurement', 'finance',
  'hr', 'safety', 'ecology', 'gr_pr', 'security', 'it', 'analytics', 'medical', 'camp', 'management']);
const EVENT_TYPES = new Set(['market', 'regulation', 'infrastructure', 'weather_disaster', 'community', 'technology', 'incident', 'other']);
const PHASES = new Set(['start', 'update', 'end']);
const LOCALITIES = new Set(['jerooy', 'talas', 'kg', 'world']);

const isInt = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const isNum = (v: unknown, lo: number, hi: number) => typeof v === 'number' && v >= lo && v <= hi;

const db = new DatabaseSync(DB);
const update = db.prepare(`UPDATE article SET scored_by = 'llm', relevant = ?, impact = ?, categories = ?, departments = ?,
  event_type = ?, event_key = ?, phase = ?, locality = ?, is_forecast = ?, confidence = ?, explanation = ? WHERE id = ?`);

let ok = 0;
const errors: string[] = [];
const seen = new Set<number>();
db.exec('BEGIN');
for (const file of readdirSync(DIR).filter(f => f.endsWith('.jsonl')).sort()) {
  readFileSync(join(DIR, file), 'utf8').split('\n').forEach((line, n) => {
    if (!line.trim()) return;
    const where = `${file}:${n + 1}`;
    let a: any;
    try { a = JSON.parse(line); } catch { errors.push(`${where} bad json`); return; }
    const bad: string[] = [];
    if (!Number.isInteger(a.id)) bad.push('id');
    if (!isNum(a.relevant, 0, 1)) bad.push('relevant');
    if (!isInt(a.impact, -5, 5)) bad.push('impact');
    if (!a.categories || !CATS.every(k => isInt(a.categories[k], 0, 5))) bad.push('categories');
    if (!Array.isArray(a.departments) || !a.departments.every((d: string) => DEPTS.has(d))) bad.push('departments');
    if (!EVENT_TYPES.has(a.event_type)) bad.push('event_type');
    if (typeof a.event_key !== 'string' || !a.event_key.trim()) bad.push('event_key');
    if (!PHASES.has(a.phase)) bad.push('phase');
    if (!LOCALITIES.has(a.locality)) bad.push('locality');
    if (typeof a.is_forecast !== 'boolean') bad.push('is_forecast');
    if (!isNum(a.confidence, 0, 1)) bad.push('confidence');
    if (typeof a.explanation !== 'string') bad.push('explanation');
    if (bad.length) { errors.push(`${where} id=${a.id} invalid: ${bad.join(', ')}`); return; }
    if (seen.has(a.id)) { errors.push(`${where} id=${a.id} duplicate`); return; }
    seen.add(a.id);
    const cats = Object.fromEntries(CATS.map(k => [k, a.categories[k]]));
    const res = update.run(a.relevant, a.impact, JSON.stringify(cats), JSON.stringify(a.departments), a.event_type,
      a.event_key.trim(), a.phase, a.locality, a.is_forecast ? 1 : 0, a.confidence, a.explanation, a.id);
    if (res.changes === 0) errors.push(`${where} id=${a.id} not in db`);
    else ok++;
  });
}
db.exec('COMMIT');

const missing = db.prepare('SELECT id FROM article WHERE relevant IS NULL ORDER BY id').all().map(r => r.id);
console.log(`imported: ${ok}, errors: ${errors.length}, unlabeled in db: ${missing.length}`);
errors.forEach(e => console.log('  ' + e));
if (missing.length) console.log('  missing ids: ' + missing.join(','));
