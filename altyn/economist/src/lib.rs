use std::time::Duration;

use anyhow::Context;
use chrono::{DateTime, Utc};
use sqlx::PgPool;

const FEED_URL: &str = "https://economist.kg/rss/";
const SOURCE: &str = "economist.kg";
const NEWS_TYPE: &str = "economic";
const INTERVAL: Duration = Duration::from_secs(30 * 60);

#[derive(Debug, PartialEq)]
pub struct Article {
    pub guid: String,
    pub title: String,
    pub link: String,
    pub description: Option<String>,
    pub category: Option<String>,
    pub author: Option<String>,
    pub published_at: DateTime<Utc>,
}

/// Polls the feed every 30 minutes forever. Errors are logged, never fatal.
pub async fn run(pool: PgPool, http: reqwest::Client) {
    let mut ticker = tokio::time::interval(INTERVAL);
    loop {
        ticker.tick().await;
        match poll(&pool, &http).await {
            Ok(inserted) => tracing::info!(inserted, "economist: poll done"),
            Err(err) => tracing::error!(?err, "economist: poll failed"),
        }
    }
}

pub async fn poll(pool: &PgPool, http: &reqwest::Client) -> anyhow::Result<usize> {
    let body = http
        .get(FEED_URL)
        .send()
        .await?
        .error_for_status()?
        .bytes()
        .await?;
    let articles = parse(&body)?;

    let mut inserted = 0;
    for article in &articles {
        let exists: bool =
            sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM economic_news WHERE guid = $1)")
                .bind(&article.guid)
                .fetch_one(pool)
                .await?;
        if exists {
            continue;
        }
        let mut tx = pool.begin().await?;
        let news_id: i64 = sqlx::query_scalar(
            "INSERT INTO news (type, source, published_at) VALUES ($1, $2, $3) RETURNING id",
        )
        .bind(NEWS_TYPE)
        .bind(SOURCE)
        .bind(article.published_at)
        .fetch_one(&mut *tx)
        .await?;
        sqlx::query(
            "INSERT INTO economic_news (news_id, guid, title, link, description, category, author)
             VALUES ($1, $2, $3, $4, $5, $6, $7)",
        )
        .bind(news_id)
        .bind(&article.guid)
        .bind(&article.title)
        .bind(&article.link)
        .bind(&article.description)
        .bind(&article.category)
        .bind(&article.author)
        .execute(&mut *tx)
        .await?;
        tx.commit().await?;
        inserted += 1;
    }
    Ok(inserted)
}

pub fn parse(body: &[u8]) -> anyhow::Result<Vec<Article>> {
    let channel = rss::Channel::read_from(body).context("parse rss")?;
    let mut articles = Vec::new();
    for item in channel.items() {
        let (Some(title), Some(link), Some(pub_date)) =
            (item.title(), item.link(), item.pub_date())
        else {
            tracing::warn!(?item.guid, "economist: skip item without title/link/pubDate");
            continue;
        };
        let published_at = DateTime::parse_from_rfc2822(pub_date)
            .with_context(|| format!("parse pubDate {pub_date:?}"))?
            .with_timezone(&Utc);
        articles.push(Article {
            // guid is optional in RSS; link is the stable fallback
            guid: item.guid().map_or(link, |g| g.value()).to_owned(),
            title: title.trim().to_owned(),
            link: link.to_owned(),
            description: item.description().map(|d| d.trim().to_owned()),
            category: item.categories().first().map(|c| c.name().to_owned()),
            author: item
                .dublin_core_ext()
                .and_then(|dc| dc.creators().first())
                .or(item.author.as_ref())
                .cloned(),
            published_at,
        });
    }
    Ok(articles)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_economist_item() {
        let xml = r#"<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:dc="http://purl.org/dc/elements/1.1/" version="2.0">
<channel>
    <title>Economist.kg</title>
    <link>https://economist.kg</link>
    <description>d</description>
    <item>
        <title>Заголовок</title>
        <description><![CDATA[ Описание ]]></description>
        <link>https://economist.kg/a/</link>
        <guid isPermaLink="false">6b190d8947e5980001370f20</guid>
        <category><![CDATA[Энергетика]]></category>
        <dc:creator><![CDATA[Автор]]></dc:creator>
        <pubDate>Wed, 09 Dec 2026 14:43:23 +0600</pubDate>
    </item>
    <item>
        <title>No date</title>
        <link>https://economist.kg/b/</link>
    </item>
</channel>
</rss>"#;
        let articles = parse(xml.as_bytes()).unwrap();
        assert_eq!(
            articles,
            vec![Article {
                guid: "6b190d8947e5980001370f20".into(),
                title: "Заголовок".into(),
                link: "https://economist.kg/a/".into(),
                description: Some("Описание".into()),
                category: Some("Энергетика".into()),
                author: Some("Автор".into()),
                published_at: "2026-12-09T08:43:23Z".parse().unwrap(),
            }]
        );
    }
}
