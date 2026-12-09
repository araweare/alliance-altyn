-- Fields the frontend contract needs per event: tone, five risk categories, signed impact,
-- scope, explanation and an optional action for management. NULL on rows analyzed by the old prompt.
ALTER TABLE news_analysis
    ADD COLUMN tone              VARCHAR(8)  CHECK (tone IN ('positive', 'neutral', 'negative')),
    ADD COLUMN impact            SMALLINT    CHECK (impact BETWEEN -5 AND 5),
    ADD COLUMN scope             VARCHAR(8)  CHECK (scope IN ('local', 'national', 'global')),
    ADD COLUMN confidence        REAL        CHECK (confidence BETWEEN 0 AND 1),
    ADD COLUMN explanation       TEXT,
    ADD COLUMN risk_economic     SMALLINT    CHECK (risk_economic BETWEEN 0 AND 5),
    ADD COLUMN risk_political    SMALLINT    CHECK (risk_political BETWEEN 0 AND 5),
    ADD COLUMN risk_social       SMALLINT    CHECK (risk_social BETWEEN 0 AND 5),
    ADD COLUMN risk_technological SMALLINT   CHECK (risk_technological BETWEEN 0 AND 5),
    ADD COLUMN risk_natural      SMALLINT    CHECK (risk_natural BETWEEN 0 AND 5),
    ADD COLUMN advice_action     TEXT,
    ADD COLUMN advice_kind       VARCHAR(16) CHECK (advice_kind IN ('avoid', 'prepare', 'opportunity', 'check')),
    ADD COLUMN advice_urgency    VARCHAR(8)  CHECK (advice_urgency IN ('now', 'today', 'week'));

-- Old rows lack the new fields; reset attempts so `analyze` redoes them with the new prompt.
UPDATE news_analysis SET attempts = 0;

-- Department ids now match the frontend contract.
UPDATE news_relevance SET department = CASE department
    WHEN 'processing_plant' THEN 'plant'
    WHEN 'asset_maintenance' THEN 'assets'
    WHEN 'geotechnical' THEN 'geotech'
    WHEN 'capital_construction' THEN 'construction'
    WHEN 'gr_pr' THEN 'gr-pr'
    WHEN 'data_innovation' THEN 'analytics'
    ELSE department
END;
