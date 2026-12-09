use std::time::Duration;

use sqlx::PgPool;

const FEED_URL: &str = "https://economist.kg/rss/";
const SOURCE: &str = "economist.kg";
const INTERVAL: Duration = Duration::from_secs(30 * 60);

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
    let articles = crate::rssnews::parse(&body)?;
    crate::rssnews::save(pool, SOURCE, &articles).await
}

#[cfg(test)]
mod tests {
    use crate::rssnews::{Article, parse};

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
