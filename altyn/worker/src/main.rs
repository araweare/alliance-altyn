mod economist;
mod kaktus;
mod mining;
mod openmeteo;
mod rssnews;

use std::time::Duration;

use anyhow::Context;
use sqlx::postgres::PgPoolOptions;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()),
        )
        .init();

    let database_url = std::env::var("DATABASE_URL")?;
    let pool = PgPoolOptions::new()
        .max_connections(5)
        .connect(&database_url)
        .await?;
    sqlx::migrate!("../migrations").run(&pool).await?;

    let http = reqwest::Client::builder()
        .user_agent(concat!("altyn-worker/", env!("CARGO_PKG_VERSION")))
        .timeout(Duration::from_secs(30))
        .build()?;

    // `worker analyze`: one-shot analysis of pending news; paid API, so not part of the loop.
    if std::env::args().nth(1).as_deref() == Some("analyze") {
        let api_key = std::env::var("DEEPSEEK_API_KEY").context("DEEPSEEK_API_KEY")?;
        return analyzer::run(&pool, &analyzer::Analyzer::new(http, api_key)).await;
    }

    // Workers loop forever; exit if any panics.
    tokio::select! {
        res = tokio::spawn(openmeteo::run(pool.clone(), http.clone())) => res?,
        res = tokio::spawn(economist::run(pool.clone(), http.clone())) => res?,
        res = tokio::spawn(kaktus::run(pool.clone(), http.clone())) => res?,
        res = tokio::spawn(mining::run(pool, http)) => res?,
    }
    Ok(())
}
