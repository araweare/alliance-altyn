mod economist;
mod kaktus;
mod openmeteo;
mod rssnews;

use std::time::Duration;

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

    // Workers loop forever; exit if any panics.
    tokio::select! {
        res = tokio::spawn(openmeteo::run(pool.clone(), http.clone())) => res?,
        res = tokio::spawn(economist::run(pool.clone(), http.clone())) => res?,
        res = tokio::spawn(kaktus::run(pool, http)) => res?,
    }
    Ok(())
}
