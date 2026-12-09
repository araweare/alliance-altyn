use std::time::Duration;

use anyhow::Context;
use chrono::NaiveDateTime;
use serde::Deserialize;
use sqlx::PgPool;

use crate::rssnews::Article;

// WordPress REST API; _embed pulls author and category names in the same request.
const API_URL: &str =
    "https://www.mining.com/wp-json/wp/v2/posts?per_page=50&_embed=author,wp:term";
const SOURCE: &str = "mining.com";
const INTERVAL: Duration = Duration::from_secs(30 * 60);
// CloudFront returns 403 for the default altyn-worker UA.
const USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

#[derive(Deserialize)]
struct Post {
    guid: Rendered,
    link: String,
    title: Rendered,
    excerpt: Option<Rendered>,
    // WordPress returns UTC time without offset
    date_gmt: NaiveDateTime,
    #[serde(rename = "_embedded", default)]
    embedded: Embedded,
}

#[derive(Deserialize)]
struct Rendered {
    rendered: String,
}

#[derive(Deserialize, Default)]
struct Embedded {
    #[serde(default)]
    author: Vec<Author>,
    // one array per taxonomy: categories first, then tags
    #[serde(rename = "wp:term", default)]
    terms: Vec<Vec<Term>>,
}

#[derive(Deserialize)]
struct Author {
    // absent when the users endpoint is restricted
    name: Option<String>,
}

#[derive(Deserialize)]
struct Term {
    name: String,
    taxonomy: String,
}

/// Polls the API every 30 minutes forever. Errors are logged, never fatal.
pub async fn run(pool: PgPool, http: reqwest::Client) {
    let mut ticker = tokio::time::interval(INTERVAL);
    loop {
        ticker.tick().await;
        match poll(&pool, &http).await {
            Ok(inserted) => tracing::info!(inserted, "mining: poll done"),
            Err(err) => tracing::error!(?err, "mining: poll failed"),
        }
    }
}

pub async fn poll(pool: &PgPool, http: &reqwest::Client) -> anyhow::Result<usize> {
    let body = http
        .get(API_URL)
        .header(reqwest::header::USER_AGENT, USER_AGENT)
        .send()
        .await?
        .error_for_status()?
        .bytes()
        .await?;
    let articles = parse(&body)?;
    crate::rssnews::save(pool, SOURCE, &articles).await
}

fn parse(body: &[u8]) -> anyhow::Result<Vec<Article>> {
    let posts: Vec<Post> = serde_json::from_slice(body).context("parse mining.com posts")?;
    Ok(posts
        .into_iter()
        .map(|post| Article {
            guid: post.guid.rendered,
            title: post.title.rendered.trim().to_owned(),
            link: post.link,
            description: post.excerpt.map(|e| e.rendered.trim().to_owned()),
            category: post
                .embedded
                .terms
                .into_iter()
                .flatten()
                .find(|t| t.taxonomy == "category")
                .map(|t| t.name),
            author: post.embedded.author.into_iter().find_map(|a| a.name),
            published_at: post.date_gmt.and_utc(),
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_mining_post() {
        let json = r#"[
            {
                "id": 1188001,
                "date_gmt": "2026-12-09T09:03:13",
                "guid": {"rendered": "https://www.mining.com/?p=1188001"},
                "link": "https://www.mining.com/gold-price-record/",
                "title": {"rendered": " Gold price hits record "},
                "excerpt": {"rendered": "<p>Gold rose.</p>\n"},
                "_embedded": {
                    "author": [{"id": 7, "name": "Staff Writer"}],
                    "wp:term": [
                        [{"id": 3, "name": "Gold", "taxonomy": "category"}],
                        [{"id": 9, "name": "price", "taxonomy": "post_tag"}]
                    ]
                }
            },
            {
                "id": 1188002,
                "date_gmt": "2026-12-09T10:00:00",
                "guid": {"rendered": "https://www.mining.com/?p=1188002"},
                "link": "https://www.mining.com/b/",
                "title": {"rendered": "No embeds"},
                "_embedded": {"author": [{"code": "rest_user_invalid_id"}]}
            }
        ]"#;
        let articles = parse(json.as_bytes()).unwrap();
        assert_eq!(
            articles,
            vec![
                Article {
                    guid: "https://www.mining.com/?p=1188001".into(),
                    title: "Gold price hits record".into(),
                    link: "https://www.mining.com/gold-price-record/".into(),
                    description: Some("<p>Gold rose.</p>".into()),
                    category: Some("Gold".into()),
                    author: Some("Staff Writer".into()),
                    published_at: "2026-12-09T09:03:13Z".parse().unwrap(),
                },
                Article {
                    guid: "https://www.mining.com/?p=1188002".into(),
                    title: "No embeds".into(),
                    link: "https://www.mining.com/b/".into(),
                    description: None,
                    category: None,
                    author: None,
                    published_at: "2026-12-09T10:00:00Z".parse().unwrap(),
                },
            ]
        );
    }
}
