-- Schema from ../README.md («Сущности»).
-- Datetimes: ISO-8601 UTC text. Vectors: float32 BLOB. Enums/dicts/lists: TEXT (JSON for dicts/lists). Bools: 0/1.

CREATE TABLE article (
  id            INTEGER PRIMARY KEY,
  -- parser
  title         TEXT NOT NULL,
  text          TEXT NOT NULL,             -- markdown from defuddle
  source        TEXT NOT NULL,             -- domain: 24.kg, economist.kg
  url           TEXT NOT NULL UNIQUE,
  published_at  TEXT NOT NULL,
  fetched_at    TEXT NOT NULL,
  -- parser metadata (not in README, cheap to keep)
  description   TEXT,
  author        TEXT,
  tags          TEXT,                      -- JSON array
  word_count    INTEGER,
  -- code
  embedding     BLOB,
  cluster_id    INTEGER REFERENCES cluster(id),
  scored_by     TEXT CHECK (scored_by IN ('llm', 'fallback')),
  -- LLM
  relevant      REAL CHECK (relevant BETWEEN 0 AND 1),
  impact        INTEGER CHECK (impact BETWEEN -5 AND 5),
  categories    TEXT,                      -- JSON {econ, pol, soc, tech, nat}: 0..5
  departments   TEXT,                      -- JSON array
  event_type    TEXT CHECK (event_type IN ('market', 'regulation', 'infrastructure', 'weather_disaster', 'community', 'technology', 'incident', 'other')),
  event_key     TEXT,
  phase         TEXT CHECK (phase IN ('start', 'update', 'end')),
  locality      TEXT CHECK (locality IN ('jerooy', 'talas', 'kg', 'world')),
  is_forecast   INTEGER CHECK (is_forecast IN (0, 1)),
  confidence    REAL CHECK (confidence BETWEEN 0 AND 1),
  explanation   TEXT
);
CREATE INDEX article_published_at ON article (published_at);
CREATE INDEX article_cluster_id ON article (cluster_id);

CREATE TABLE cluster (
  id                INTEGER PRIMARY KEY,
  centroid          BLOB,
  event_key         TEXT NOT NULL,
  event_type        TEXT NOT NULL CHECK (event_type IN ('market', 'regulation', 'infrastructure', 'weather_disaster', 'community', 'technology', 'incident', 'other')),
  status            TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  first_seen        TEXT NOT NULL,
  last_seen         TEXT NOT NULL,
  resolved_at       TEXT,
  n_articles        INTEGER NOT NULL DEFAULT 0,
  n_sources         INTEGER NOT NULL DEFAULT 0,
  impact            REAL CHECK (impact BETWEEN -5 AND 5),
  categories        TEXT,                  -- JSON {econ, pol, soc, tech, nat}: 0..5
  departments       TEXT,                  -- JSON array
  locality          TEXT CHECK (locality IN ('jerooy', 'talas', 'kg', 'world')),
  is_forecast       INTEGER CHECK (is_forecast IN (0, 1)),
  confidence        REAL CHECK (confidence BETWEEN 0 AND 1),
  representative_id INTEGER REFERENCES article(id)
);
CREATE INDEX cluster_event_key ON cluster (event_key, status);

CREATE TABLE indicator (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  source      TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('market', 'threshold')),
  direction   INTEGER CHECK (direction IN (-1, 1)),
  thresholds  TEXT,                        -- JSON [{from, to, score}]
  weight      REAL NOT NULL
);

CREATE TABLE indicator_value (
  indicator_id INTEGER NOT NULL REFERENCES indicator(id),
  ts           TEXT NOT NULL,
  value        REAL NOT NULL,
  PRIMARY KEY (indicator_id, ts)
);

CREATE TABLE index_snapshot (
  id            INTEGER PRIMARY KEY,
  ts            TEXT NOT NULL,
  value         REAL NOT NULL CHECK (value BETWEEN -5 AND 5),
  s_raw         REAL NOT NULL,
  params        TEXT NOT NULL,             -- JSON {K, lambda, beta, w_k}
  contributions TEXT NOT NULL              -- JSON [{source_type, source_id, contrib, delta}]
);
CREATE INDEX index_snapshot_ts ON index_snapshot (ts);
