// Api for the site: the contract is frontend/src/shared/api/contract.ts. No framework, no external services are required.
// Works on a copy of news.db (pipeline/.work), so news typed in by hand never gets into the committed dataset.
// Usage: node src/server.ts   PORT=8000  COLLECT=0 (no crawling)  CORS_ORIGIN=https://site  DB=path/to/news.db
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import type { AssessRequest, Period, RiskCategory } from '../../frontend/src/shared/api/contract.ts';
import { recluster } from './cluster.ts';
import { normKey } from './core.ts';
import { DATASET, openDb, toBlob } from './db.ts';
import { embed, embedMissing, loadEmbedder } from './embed.ts';
import { saveSnapshots } from './index.ts';
import { updateIndicators } from './indicators.ts';
import { labelMissing, saveLabels } from './label.ts';
import { label, train } from './model.ts';
import { loadState, type State } from './state.ts';
import { departmentsView, eventView, eventsView, flowView, fromSite, indexView, indicatorsView, pipelineView, recommendationsView, type Health } from './view.ts';

const PORT = Number(process.env.PORT ?? 8000);
const COLLECT = process.env.COLLECT !== '0';
const STALE_MS = 5 * 60_000; // recompute the decay at least every 5 minutes
const UPDATE_MS = 30 * 60_000; // news and indicators
const MAX_BODY = 200_000;
const MAX_AGE_MS = 30 * 24 * 3600e3; // of a typed news item: the site shows the index for 30 days

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const log = (text: string) => console.log(`${new Date().toTimeString().slice(0, 8)} ${text}`);

// --- working copy --------------------------------------------------------------

function openWorkingCopy() {
  const source = process.env.DB ?? DATASET;
  const dir = path('../.work/');
  const work = `${dir}news.db`, stamp = `${dir}source`;
  const { size, mtimeMs } = statSync(source);
  const version = `${size} ${mtimeMs}`;
  mkdirSync(dir, { recursive: true });
  // a new news.db from git replaces the old copy together with the news typed in by hand
  if (!existsSync(work) || !existsSync(stamp) || readFileSync(stamp, 'utf8') !== version) {
    for (const suffix of ['', '-wal', '-shm']) rmSync(work + suffix, { force: true });
    copyFileSync(source, work);
    writeFileSync(stamp, version);
  }
  return { db: openDb(work), work };
}

const { db, work } = openWorkingCopy();
const health: Health = { model: 'loading', errors: {}, fetchedAt: {} };

labelMissing(db);
let { joined } = recluster(db);
let state: State = loadState(db);
const model = train([...state.articles.values()]);

function rebuild(recompute = true) {
  if (recompute) ({ joined } = recluster(db));
  state = loadState(db);
  saveSnapshots(db, state.moments);
}

function current(): State {
  if (Date.now() - state.until > STALE_MS) state = loadState(db);
  return state;
}

// Writes go one after another: crawling, typed news and removals all rebuild the same clusters
let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(run: () => Promise<T>): Promise<T> {
  const result = queue.then(run);
  queue = result.catch(() => {});
  return result;
}

// --- background updates ----------------------------------------------------------

log('loading the embedding model; the first start downloads it once (555 MB), until then news are rated by the rules');
const embedderReady = loadEmbedder().then(
  () => { health.model = 'ready'; log('embedding model is ready'); },
  (e: Error) => { health.model = 'unavailable'; log(`embedding model is unavailable, rules work alone: ${e.message}`); },
);

async function refreshIndicators() {
  const errors = await updateIndicators(db);
  for (const { name } of state.indicators) {
    delete health.errors[name];
    if (!errors[name]) health.fetchedAt[name] = Date.now();
  }
  Object.assign(health.errors, errors);
  const failed = Object.entries(errors).map(([name, e]) => `${name}: ${e}`);
  log(failed.length ? `indicators, kept last values for ${failed.join('; ')}` : 'indicators updated');
}

/** The same crawler that has built the dataset, pointed at the working copy. */
function crawl(): Promise<void> {
  // without news typed in by hand: they are dated «now» and would hide the articles published before them
  const { last } = db.prepare("SELECT max(published_at) last FROM article WHERE url NOT LIKE 'manual:%'").get() as { last: string };
  const from = new Date(Date.parse(last) + 6 * 3600e3).toISOString().slice(0, 10);
  return new Promise(resolve => {
    const child = spawn(process.execPath, [path('../../dataset-builder/src/main.ts'), from, work], { env: { ...process.env, NODE_NO_WARNINGS: '1' } });
    const errors: string[] = [];
    const done: string[] = [];
    child.stdout.on('data', chunk => done.push(...String(chunk).split('\n').filter(l => l.includes('done'))));
    child.stderr.on('data', chunk => errors.push(String(chunk)));
    child.on('error', e => errors.push(e.message));
    child.on('close', code => {
      for (const source of ['24.kg', 'economist.kg']) {
        const line = done.find(l => l.startsWith(source));
        const failed = code !== 0 || !line || errors.some(e => e.startsWith(`${source}: listing stopped at page 1:`));
        if (failed) health.errors[source] = 'down';
        else { delete health.errors[source]; health.fetchedAt[source] = Date.now(); }
      }
      log(code === 0 ? `news: ${done.join('; ')}` : `news crawler failed: ${errors.join(' ').trim().split('\n')[0]}`);
      resolve();
    });
  });
}

async function update() {
  await refreshIndicators().catch((e: Error) => log(`indicators: ${e.message}`));
  if (COLLECT) {
    await crawl();
    await embedderReady;
    await exclusive(async () => {
      if (health.model === 'ready') await embedMissing(db);
      const labeled = labelMissing(db, model);
      if (labeled) log(`labeled ${labeled} new articles`);
    });
  }
  await exclusive(async () => rebuild());
}

// --- «новость на вход» ------------------------------------------------------------

class BadRequest extends Error {}

function readAssess(body: unknown): Required<Pick<AssessRequest, 'title' | 'text'>> & { source: string; at: number } {
  const { title, text, source, publishedAt } = (body ?? {}) as Record<string, unknown>;
  if (typeof text !== 'string' || !text.trim()) throw new BadRequest('Нужен текст новости');
  const clean = text.trim().slice(0, 20_000);
  const head = typeof title === 'string' && title.trim() ? title.trim() : clean.split(/(?<=[.!?])\s|\n/)[0];
  const at = typeof publishedAt === 'string' ? Date.parse(publishedAt) : NaN;
  if (at < Date.now() - MAX_AGE_MS) throw new BadRequest('Индекс считается за последние 30 дней, эта новость старше');
  return {
    title: head.slice(0, 500), text: clean, at: Number.isNaN(at) ? Date.now() : Math.min(at, Date.now()),
    source: typeof source === 'string' && source.trim() ? source.trim().slice(0, 200) : 'Введено вручную',
  };
}

const assess = (body: unknown) => {
  const news = readAssess(body);
  return exclusive(async () => {
    const v = health.model === 'ready' ? (await embed([news]))[0] : null;
    // the same article may already be in the dataset with LLM labels: they are better than our own model
    const known = [...state.articles.values()].find(a => a.scored_by === 'llm' && normKey(a.title) === normKey(news.title));
    const labels = known ?? label(model, { ...news, v });
    const { lastInsertRowid } = db.prepare(`INSERT INTO article (title, text, source, url, published_at, fetched_at, embedding)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).run(news.title, news.text, news.source, `manual:${randomUUID()}`,
      new Date(news.at).toISOString(), new Date().toISOString(), v && toBlob(v));
    const id = Number(lastInsertRowid);
    saveLabels(db, id, labels);
    rebuild();
    const flow = flowView(state, id, joined.get(id) ?? null);
    log(`assess: impact ${labels.impact}, relevant ${labels.relevant}, index ${flow.index.before} → ${flow.index.after}: ${news.title.slice(0, 80)}`);
    return { ...eventView(state, `a${id}`)!, flow };
  });
};

const remove = (id: number) => exclusive(async () => {
  const { changes } = db.prepare("DELETE FROM article WHERE id = ? AND url LIKE 'manual:%'").run(id);
  if (changes) rebuild();
  return changes > 0;
});

// --- http --------------------------------------------------------------------------

async function readJson(req: IncomingMessage) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > MAX_BODY) throw new BadRequest('Слишком длинный текст');
  }
  try { return JSON.parse(body); } catch { throw new BadRequest('Нужен JSON с полями title и text'); }
}

function allowedOrigin(origin?: string) {
  if (!origin) return undefined;
  if (process.env.CORS_ORIGIN?.split(',').includes(origin)) return origin;
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ? origin : undefined;
}

async function route(req: IncomingMessage, url: URL): Promise<{ status?: number; body: unknown }> {
  const q = url.searchParams;
  const period: Period = q.get('period') === '30d' ? '30d' : '7d';
  const department = fromSite(q.get('department'));
  const key = `${req.method} ${url.pathname}`;
  const [, removed] = key.match(/^DELETE \/api\/assess\/(\d+)$/) ?? [];
  const [, event] = key.match(/^GET \/api\/events\/([ac]\d+)$/) ?? [];

  if (event) { const body = eventView(current(), event); return body ? { body } : { status: 404, body: { error: 'Событие не найдено' } }; }
  if (removed) return (await remove(Number(removed))) ? { body: { removed: true } } : { status: 404, body: { error: 'Новость не найдена' } };
  switch (key) {
    case 'GET /api/health': return { body: 'OK' };
    case 'GET /api/index': return { body: indexView(current(), period, department) };
    case 'GET /api/departments': return { body: departmentsView(current()) };
    case 'GET /api/events': return { body: eventsView(current(), { period, department, category: (q.get('category') as RiskCategory) ?? undefined }) };
    case 'GET /api/indicators': return { body: indicatorsView(current()) };
    case 'GET /api/recommendations': return { body: recommendationsView(current(), department) };
    case 'GET /api/pipeline/status': return { body: pipelineView(current(), health) };
    case 'POST /api/assess': return { body: await assess(await readJson(req)) };
    default: return { status: 404, body: { error: 'Нет такого адреса' } };
  }
}

function send(res: ServerResponse, status: number, body: unknown) {
  const isText = typeof body === 'string';
  res.writeHead(status, { 'Content-Type': isText ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(isText ? body : JSON.stringify(body));
}

createServer(async (req, res) => {
  const origin = allowedOrigin(req.headers.origin);
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  try {
    const { status = 200, body } = await route(req, new URL(req.url ?? '/', 'http://localhost'));
    send(res, status, body);
  } catch (e) {
    if (e instanceof BadRequest) return send(res, 400, { error: e.message });
    console.error(e);
    send(res, 500, { error: 'Ошибка сервера' });
  }
}).listen(PORT, () => {
  log(`api: http://localhost:${PORT}, articles ${state.articles.size}, events ${state.clusters.size}`);
  const loop = () => update().catch(e => console.error(e)).finally(() => setTimeout(loop, UPDATE_MS));
  void loop();
});
