// Everything the api needs, computed from the db at one moment: clusters, indicators and the hourly replay of the index.
import type { DatabaseSync } from 'node:sqlite';
import { byCluster, partsAt, snapshot, type Article, type Indicator, type Moment, type Params, type Snapshot } from './core.ts';
import { loadArticles } from './db.ts';
import { computeIndex } from './index.ts';
import { loadIndicators } from './indicators.ts';
import { loadParams } from './params.ts';

export type State = {
  db: DatabaseSync; until: number; params: Params; articles: Map<number, Article>; clusters: Map<number, Article[]>;
  indicators: Indicator[]; moments: Moment[];
};

export function loadState(db: DatabaseSync, until = Date.now()): State {
  const articles = loadArticles(db);
  return {
    db, until, params: loadParams(), articles: new Map(articles.map(a => [a.id, a])), clusters: byCluster(articles),
    indicators: loadIndicators(db), moments: computeIndex(db, until),
  };
}

export const snapshotNow = (s: State, department?: string): Snapshot => snapshot(s.moments[s.moments.length - 1], s.params.K, department);

/** The last hourly moment not later than t; the first one if t is before the history. */
export function momentAt(s: State, t: number): Moment {
  let found = s.moments[0];
  for (const m of s.moments) { if (m.t > t) break; found = m; }
  return found;
}

/** Index right now without one article: the «before» of a check, even if the article has been saved already. */
export function withoutArticle(s: State, id: number): Moment {
  const clusters = new Map([...s.clusters].map(([key, m]) => [key, m.filter(a => a.id !== id)] as const).filter(([, m]) => m.length));
  return { t: s.until, parts: partsAt(clusters, s.indicators, s.params.lambda, s.until) };
}
