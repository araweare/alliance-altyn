-- One row per news the analyzer has touched. score is NULL while analysis keeps failing;
-- error holds the last failure, attempts caps retries.
CREATE TABLE news_analysis (
    news_id     BIGINT      PRIMARY KEY REFERENCES news (id) ON DELETE CASCADE,
    score       SMALLINT    CHECK (score BETWEEN 0 AND 10),
    model       VARCHAR(64) NOT NULL,
    attempts    SMALLINT    NOT NULL DEFAULT 0,
    error       TEXT,
    analyzed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Only departments the news concerns; a missing row means relevance 0.
CREATE TABLE news_relevance (
    news_id    BIGINT      NOT NULL REFERENCES news_analysis (news_id) ON DELETE CASCADE,
    department VARCHAR(32) NOT NULL,
    relevance  SMALLINT    NOT NULL CHECK (relevance BETWEEN 1 AND 10),
    reason     TEXT        NOT NULL,
    PRIMARY KEY (news_id, department)
);

CREATE INDEX news_relevance_department_idx ON news_relevance (department, relevance DESC);
