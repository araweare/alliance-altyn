use anyhow::Context;
use chrono::{DateTime, Utc};
use sqlx::PgPool;

const NEWS_TYPE: &str = "rss";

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

/// Inserts articles not yet stored (by guid) under `source`. Returns inserted count.
pub async fn save(pool: &PgPool, source: &str, articles: &[Article]) -> anyhow::Result<usize> {
    let mut inserted = 0;
    for article in articles {
        let exists: bool =
            sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM rss_news WHERE guid = $1)")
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
        .bind(source)
        .bind(article.published_at)
        .fetch_one(&mut *tx)
        .await?;
        sqlx::query(
            "INSERT INTO rss_news (news_id, guid, title, link, description, category, author)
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
            tracing::warn!(?item.guid, "rss: skip item without title/link/pubDate");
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
