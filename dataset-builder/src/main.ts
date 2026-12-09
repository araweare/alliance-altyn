// Collects news from 24.kg and economist.kg into SQLite. Parsing only, no LLM.
// Usage: node src/main.ts [--only-24kg | --only-economist] [--browser] [from=2026-11-27] [db=news.db]
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { parseHTML } from 'linkedom';
import { Defuddle } from 'defuddle/node';
import type { Browser, Page } from 'playwright';

const { values: opts, positionals } = parseArgs({
  allowPositionals: true,
  options: { 'only-24kg': { type: 'boolean' }, 'only-economist': { type: 'boolean' }, browser: { type: 'boolean' } },
});
if (opts['only-24kg'] && opts['only-economist']) throw new Error('--only-24kg and --only-economist are exclusive');
const FROM = positionals[0] ?? '2026-11-27';
const DB_PATH = positionals[1] ?? 'news.db';
// Dates on both sites are Bishkek time (UTC+6).
const fromMs = Date.parse(`${FROM}T00:00:00+06:00`);
if (Number.isNaN(fromMs)) throw new Error(`bad date: ${FROM}`);

// --- db + migrations (PRAGMA user_version = number of applied files) ---
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
const migrationsDir = new URL('../migrations/', import.meta.url);
const migrations = readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
const applied = (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
for (let i = applied; i < migrations.length; i++) {
  db.exec('BEGIN');
  try {
    db.exec(readFileSync(new URL(migrations[i], migrationsDir), 'utf8'));
    db.exec(`PRAGMA user_version = ${i + 1}`);
    db.exec('COMMIT');
    console.log(`migrated: ${migrations[i]}`);
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

const exists = db.prepare('SELECT 1 FROM article WHERE url = ?');
const insert = db.prepare(`
  INSERT INTO article (title, text, source, url, published_at, fetched_at, description, author, tags, word_count)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

// --- http: per-host request interval, retries on transient failures ---
// economist.kg throws a bot challenge on fast crawling, so it gets a slower pace.
const INTERVAL_MS: Record<string, number> = { 'economist.kg': 3000 };
const nextSlot = new Map<string, number>();
async function takeSlot(host: string) {
  const wait = (nextSlot.get(host) ?? 0) - Date.now();
  if (wait > 0) await sleep(wait);
  nextSlot.set(host, Date.now() + (INTERVAL_MS[host] ?? 1000));
}

async function get(url: string): Promise<string> {
  const host = new URL(url).host;
  for (let attempt = 1; ; attempt++) {
    await takeSlot(host);
    let error: string;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
      },
      signal: AbortSignal.timeout(30_000),
    }).catch((e: Error) => e);
    if (res instanceof Error) {
      error = res.message;
    } else {
      const body = await res.text();
      // economist.kg sometimes answers 200 with a bot challenge page instead of content.
      if (res.ok && !body.includes('<title>Client Challenge</title>')) return body;
      if (res.status === 404) throw new Error(`HTTP 404 ${url}`);
      error = res.ok ? 'client challenge' : `HTTP ${res.status}`;
    }
    if (attempt === 3) throw new Error(`${error} ${url}`);
    await sleep(attempt * 15_000);
  }
}

// --- --browser: economist.kg pages go through real Chromium (visible window), which passes the JS challenge fetch cannot ---
let browser: Browser | undefined;
let page: Page | undefined;
async function browserGet(url: string): Promise<string> {
  if (!page) {
    const { chromium } = await import('playwright');
    browser = await chromium.launch({ headless: false });
    page = await browser.newPage({ locale: 'ru-RU' });
  }
  await takeSlot(new URL(url).host);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  // The challenge page solves itself and reloads into the real page; give it time.
  await page.waitForFunction("document.title !== 'Client Challenge'", null, { timeout: 30_000 }).catch(() => {});
  const html = await page.content();
  if (html.includes('<title>Client Challenge</title>')) throw new Error(`client challenge in browser ${url}`);
  return html;
}

// --- listings: return candidate article URLs, newest first ---
async function list24(): Promise<string[]> {
  const urls: string[] = [];
  const thisYear = new Date().getUTCFullYear();
  for (let year = new Date(fromMs).getUTCFullYear(); year <= thisYear; year++) {
    const xml = await get(`https://24.kg/sitemaps/current/sitemap_rus_${year}.xml`);
    // lastmod >= publication date, so this is a superset; exact filter by published_at later.
    for (const [, loc, lastmod] of xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)) {
      if (lastmod.slice(0, 10) >= FROM) urls.push(loc.trim());
    }
  }
  return urls;
}

async function listEconomist(): Promise<string[]> {
  const urls: string[] = [];
  // /archive/ is a plain reverse-chronological list; /page/N/ and sitemap-posts.xml are behind a bot challenge.
  for (let n = 1; n <= 200; n++) {
    let html: string;
    try {
      const url = `https://economist.kg/archive/${n === 1 ? '' : `page/${n}/`}`;
      html = opts.browser ? await browserGet(url) : await get(url);
    } catch (e) {
      // Bot challenge can block deeper pages; keep what we have, a re-run continues from the db.
      console.error(`economist.kg: listing stopped at page ${n}: ${e instanceof Error ? e.message : e}`);
      break;
    }
    const paths = [...html.matchAll(/class="post__title-link" href="([^"]+)"/g)].map((m) => m[1]);
    if (paths.length === 0) break;
    let older = false;
    for (const path of paths) {
      const d = path.match(/\/(\d{4})\/(\d{2})\/(\d{2})\//);
      if (d && `${d[1]}-${d[2]}-${d[3]}` < FROM) older = true;
      else urls.push(new URL(path, 'https://economist.kg').href);
    }
    if (older) break;
  }
  return urls;
}

// --- per site: list, fetch, extract, store ---
async function crawl(source: string, list: () => Promise<string[]>) {
  const urls = [...new Set(await list())].filter((u) => !exists.get(u));
  console.log(`${source}: ${urls.length} new urls`);
  let saved = 0, failed = 0, outOfRange = 0;
  for (const [i, url] of urls.entries()) {
    try {
      const html = opts.browser && source === 'economist.kg' ? await browserGet(url) : await get(url);
      const fetchedAt = new Date().toISOString();
      const { document } = parseHTML(html);
      const meta = (prop: string) =>
        [...document.querySelectorAll(`meta[property="${prop}"]`)].map((m) => m.getAttribute('content') ?? '').filter(Boolean);
      const tags = meta('article:tag');
      const publishedRaw = meta('article:published_time')[0];
      // Defuddle mutates the document, so read meta tags first.
      const r = await Defuddle(document, url, { markdown: true });
      const published = publishedRaw || r.published;
      const publishedAt = published && !Number.isNaN(Date.parse(published)) ? new Date(published).toISOString() : fetchedAt;
      if (Date.parse(publishedAt) < fromMs) {
        outOfRange++;
        continue;
      }
      if (!r.content.trim()) throw new Error('empty content');
      insert.run(r.title, r.content, source, url, publishedAt, fetchedAt,
        r.description || null, r.author || null, JSON.stringify(tags), r.wordCount ?? null);
      saved++;
    } catch (e) {
      failed++;
      console.error(`${source}: ${e instanceof Error ? e.message : e}`);
    }
    if ((i + 1) % 50 === 0) console.log(`${source}: ${i + 1}/${urls.length}`);
  }
  console.log(`${source}: done, saved ${saved}, failed ${failed}, before ${FROM} ${outOfRange}`);
}

// Sites run in parallel; each is sequential, so the per-host limit holds.
await Promise.all([
  opts['only-economist'] || crawl('24.kg', list24),
  opts['only-24kg'] || crawl('economist.kg', listEconomist),
]);
await browser?.close();
db.close();
