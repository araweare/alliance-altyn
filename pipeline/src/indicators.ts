// External indicators as numbers: gold, USD/KGS, diesel, fresh snow on the passes. Public sources, no API keys.
// A source that does not answer keeps its last stored values. Usage: node src/indicators.ts [db]
import type { DatabaseSync } from 'node:sqlite';
import { DAY, type Indicator } from './core.ts';
import { DATASET, openDb, transaction } from './db.ts';

type Point = { ts: string; value: number };
type Source = Omit<Indicator, 'id' | 'values'> & { load: () => Promise<Point[]> };

async function get(url: string) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${new URL(url).host}`);
  return res;
}

const iso = (ms: number) => new Date(ms).toISOString();

/** Daily closes for half a year: σ needs 90 days before the first news. */
async function yahoo(symbol: string): Promise<Point[]> {
  const res = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=6mo&interval=1d`);
  const { chart } = (await res.json()) as any;
  const { timestamp, indicators, meta } = chart.result[0];
  const close: (number | null)[] = indicators.quote[0].close;
  return timestamp.flatMap((t: number, i: number) => {
    if (close[i] === null) return [];
    // a daily bar is stamped with the start of the session, its close is known at ~22:00 UTC
    const at = Math.min(Math.floor((t * 1000) / DAY) * DAY + 22 * 3600e3, meta.regularMarketTime * 1000);
    return [{ ts: iso(at), value: close[i] }];
  });
}

/** Official USD rate by day. The rate for a date is published the evening before, valid from midnight in Bishkek. */
async function nbkr(): Promise<Point[]> {
  const day = (ms: number, p: string) => {
    const [y, m, d] = iso(ms).slice(0, 10).split('-');
    return `${p}_day=${d}&${p}_month=${m}&${p}_year=${y}`;
  };
  const res = await get(`https://www.nbkr.kg/index1.jsp?item=1562&lang=RUS&valuta_id=15&${day(Date.now() - 180 * DAY, 'beg')}&${day(Date.now() + DAY, 'end')}`);
  const html = await res.text();
  return [...html.matchAll(/<!--date-->(\d\d)\.(\d\d)\.(\d{4})<!--date-->[\s\S]*?<!--value-->([\d,. ]+)<!--value-->/g)]
    .map(([, d, m, y, v]) => ({ ts: iso(Date.parse(`${y}-${m}-${d}T00:00:00+06:00`)), value: Number(v.replace(/\s/g, '').replace(',', '.')) }));
}

// Both roads from Bishkek to the mine: Too-Ashuu and Otmok. The worse pass decides.
const PASSES = { latitude: '42.337,42.28', longitude: '73.812,73.18', elevation: '3180,3326' };
const SNOW_HOURS = 72;

async function passSnow(): Promise<Point[]> {
  const query = new URLSearchParams({ ...PASSES, hourly: 'snowfall', past_days: '92', forecast_days: '1', timezone: 'GMT' });
  const passes = (await (await get(`https://api.open-meteo.com/v1/forecast?${query}`)).json()) as any[];
  const time: string[] = passes[0].hourly.time;
  const points: Point[] = [];
  for (let i = SNOW_HOURS; i < time.length; i += 3) {
    const at = Date.parse(`${time[i]}Z`);
    if (at > Date.now()) break;
    const fresh = passes.map(p => p.hourly.snowfall.slice(i - SNOW_HOURS + 1, i + 1).reduce((s: number, x: number | null) => s + (x ?? 0), 0));
    points.push({ ts: iso(at), value: Math.round(Math.max(...fresh) * 10) / 10 });
  }
  return points;
}

// Weights, directions and thresholds: README «Вклад показателя».
const SOURCES: Source[] = [
  { name: 'gold', title: 'Золото, биржа COMEX, $/унц.', source: 'Yahoo Finance, GC=F', kind: 'market', direction: 1, thresholds: null,
    weight: 0.50, load: () => yahoo('GC=F') },
  { name: 'usd_kgs', title: 'Доллар, курс НБКР, сом', source: 'НБКР', kind: 'market', direction: 1, thresholds: null,
    weight: 0.15, load: nbkr },
  // no public daily series for diesel in Kyrgyzstan: the exchange price leads the local one
  { name: 'diesel', title: 'Дизель, биржа NYMEX, $/галлон', source: 'Yahoo Finance, HO=F', kind: 'market', direction: -1, thresholds: null,
    weight: 0.15, load: () => yahoo('HO=F') },
  { name: 'pass_snow', title: 'Свежий снег на перевалах за 72 ч, см', source: 'Open-Meteo: Тоо-Ашуу, Отмок', kind: 'threshold', direction: null,
    thresholds: [{ from: null, to: 20, score: 0 }, { from: 20, to: 50, score: -2 }, { from: 50, to: null, score: -4 }],
    weight: 0.20, load: passSnow },
];

/** Fetch every source and store new values. Returns errors by indicator name. */
export async function updateIndicators(db: DatabaseSync): Promise<Record<string, string>> {
  const errors: Record<string, string> = {};
  const define = db.prepare(`INSERT INTO indicator (name, title, source, kind, direction, thresholds, weight) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (name) DO UPDATE SET title = excluded.title, source = excluded.source, kind = excluded.kind,
      direction = excluded.direction, thresholds = excluded.thresholds, weight = excluded.weight`);
  const store = db.prepare(`INSERT INTO indicator_value (indicator_id, ts, value)
    VALUES ((SELECT id FROM indicator WHERE name = ?), ?, ?) ON CONFLICT (indicator_id, ts) DO UPDATE SET value = excluded.value`);
  const results = await Promise.allSettled(SOURCES.map(s => s.load()));
  transaction(db, () => {
    SOURCES.forEach((s, i) => {
      define.run(s.name, s.title, s.source, s.kind, s.direction, s.thresholds && JSON.stringify(s.thresholds), s.weight);
      const r = results[i];
      const points = r.status === 'fulfilled' ? r.value.filter(p => Number.isFinite(p.value)) : [];
      if (!points.length) { errors[s.name] = r.status === 'rejected' ? String(r.reason?.message ?? r.reason) : 'empty answer'; return; }
      for (const p of points) store.run(s.name, p.ts, p.value);
    });
  });
  return errors;
}

export function loadIndicators(db: DatabaseSync): Indicator[] {
  const values = db.prepare('SELECT ts, value FROM indicator_value WHERE indicator_id = ? ORDER BY ts');
  return (db.prepare('SELECT * FROM indicator ORDER BY weight DESC, id').all() as any[]).map(r => ({
    ...r,
    thresholds: r.thresholds && JSON.parse(r.thresholds),
    values: (values.all(r.id) as any[]).map(x => ({ t: Date.parse(x.ts), v: x.value })),
  }));
}

if (import.meta.main) {
  const db = openDb(process.argv[2] ?? DATASET);
  const errors = await updateIndicators(db);
  for (const i of loadIndicators(db)) {
    const last = i.values.at(-1);
    console.log(`${i.name}: ${i.values.length} values, last ${last ? `${last.v} at ${iso(last.t)}` : '—'}${errors[i.name] ? `, NOT updated: ${errors[i.name]}` : ''}`);
  }
}
