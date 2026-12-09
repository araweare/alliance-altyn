use std::time::Duration;

use sqlx::PgPool;

const FEED_URL: &str = "https://kaktus.media/?rss";
const SOURCE: &str = "kaktus.media";
// Feed is high-volume (several items per hour) and keeps only the latest ones.
const INTERVAL: Duration = Duration::from_secs(10 * 60);

/// Polls the feed every 10 minutes forever. Errors are logged, never fatal.
pub async fn run(pool: PgPool, http: reqwest::Client) {
    let mut ticker = tokio::time::interval(INTERVAL);
    loop {
        ticker.tick().await;
        match poll(&pool, &http).await {
            Ok(inserted) => tracing::info!(inserted, "kaktus: poll done"),
            Err(err) => tracing::error!(?err, "kaktus: poll failed"),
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
    let articles = crate::rssnews::parse(&body)?;
    crate::rssnews::save(pool, SOURCE, &articles).await
}

#[cfg(test)]
mod tests {
    use crate::rssnews::{Article, parse};

    #[test]
    fn parses_kaktus_item() {
        let xml = r#"<?xml version="1.0" encoding="utf-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Кактус</title><link>https://kaktus.media/?rss</link><description>d</description><item><title><![CDATA[Замглавы Нацбанка рассказал, сколько у Кыргызстана золота]]></title><link>https://kaktus.media/doc/558223_zamglavy.html</link><guid>https://kaktus.media/558223</guid><pubDate>Wed, 09 Dec 2026 15:03:13 +0600</pubDate><description><![CDATA[Описание золота.  ]]></description><category>Экономика</category><enclosure url="https://data.kaktus.media/image/big/x.jpg" length="78774" type="image/jpeg"/></item></channel></rss>"#;
        let articles = parse(xml.as_bytes()).unwrap();
        assert_eq!(
            articles,
            vec![Article {
                guid: "https://kaktus.media/558223".into(),
                title: "Замглавы Нацбанка рассказал, сколько у Кыргызстана золота".into(),
                link: "https://kaktus.media/doc/558223_zamglavy.html".into(),
                description: Some("Описание золота.".into()),
                category: Some("Экономика".into()),
                author: None,
                published_at: "2026-12-09T09:03:13Z".parse().unwrap(),
            }]
        );
    }
}
