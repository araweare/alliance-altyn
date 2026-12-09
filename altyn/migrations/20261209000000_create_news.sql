-- Joined table inheritance: `news` holds common columns, children hold per-type data
-- and share the parent's primary key.
CREATE TABLE news (
    id           BIGSERIAL    PRIMARY KEY,
    type         VARCHAR(32)  NOT NULL,
    source       VARCHAR(255) NOT NULL,
    published_at TIMESTAMPTZ  NOT NULL,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX news_type_published_at_idx ON news (type, published_at DESC);

CREATE TABLE weather_news (
    news_id         BIGINT       PRIMARY KEY REFERENCES news (id) ON DELETE CASCADE,
    location        VARCHAR(255) NOT NULL,
    latitude        DOUBLE PRECISION NOT NULL,
    longitude       DOUBLE PRECISION NOT NULL,
    temperature     DOUBLE PRECISION NOT NULL,
    precipitation   DOUBLE PRECISION NOT NULL,
    wind_speed      DOUBLE PRECISION NOT NULL,
    wind_gusts      DOUBLE PRECISION NOT NULL,
    weather_code    INTEGER      NOT NULL,
    river_discharge DOUBLE PRECISION,
    -- hazard tags derived from forecast, e.g. 'heavy_rain:2026-12-11'
    hazards         VARCHAR[]    NOT NULL DEFAULT '{}',
    forecast        JSONB        NOT NULL,
    -- observation time reported by Open-Meteo; dedups repeated fetches
    observed_at     TIMESTAMPTZ  NOT NULL,
    UNIQUE (location, observed_at)
);

CREATE TABLE economic_news (
    news_id     BIGINT       PRIMARY KEY REFERENCES news (id) ON DELETE CASCADE,
    guid        VARCHAR(255) NOT NULL UNIQUE,
    title       TEXT         NOT NULL,
    link        TEXT         NOT NULL,
    description TEXT,
    category    VARCHAR(255),
    author      VARCHAR(255)
);
