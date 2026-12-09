-- economist.kg and kaktus.media both publish RSS; one child table serves every RSS source.
ALTER TABLE economic_news RENAME TO rss_news;
ALTER TABLE rss_news RENAME CONSTRAINT economic_news_pkey TO rss_news_pkey;
ALTER TABLE rss_news RENAME CONSTRAINT economic_news_guid_key TO rss_news_guid_key;
ALTER TABLE rss_news RENAME CONSTRAINT economic_news_news_id_fkey TO rss_news_news_id_fkey;
UPDATE news SET type = 'rss' WHERE type = 'economic';
