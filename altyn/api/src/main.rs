//! HTTP API for the frontend: serves the contract from `frontend/src/shared/api/contract.ts`.

mod index;

use std::sync::Arc;
use std::time::Duration as StdDuration;

use analyzer::Analyzer;
use anyhow::Context;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use chrono::{DateTime, Duration, Utc};
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use sqlx::postgres::PgPoolOptions;
use tower_http::cors::CorsLayer;

const WEATHER_LOCATION: &str = "Talas, Kyrgyzstan";

struct App {
    pool: PgPool,
    /// None without DEEPSEEK_API_KEY: data is still served, only /api/assess is unavailable.
    analyzer: Option<Analyzer>,
}

type AppState = State<Arc<App>>;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()),
        )
        .init();

    let pool = PgPoolOptions::new()
        .max_connections(5)
        .connect(&std::env::var("DATABASE_URL").context("DATABASE_URL")?)
        .await?;
    sqlx::migrate!("../migrations").run(&pool).await?;

    let http = reqwest::Client::builder()
        .timeout(StdDuration::from_secs(60))
        .build()?;
    let analyzer = std::env::var("DEEPSEEK_API_KEY")
        .ok()
        .map(|key| Analyzer::new(http, key));
    if analyzer.is_none() {
        tracing::warn!("DEEPSEEK_API_KEY not set: /api/assess disabled");
    }

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/index", get(get_index))
        .route("/api/events", get(get_events))
        .route("/api/events/{id}", get(get_event))
        .route("/api/indicators", get(get_indicators))
        .route("/api/recommendations", get(get_recommendations))
        .route("/api/pipeline/status", get(get_pipeline))
        .route("/api/assess", post(assess))
        // The frontend runs on another origin (localhost:3000) and calls the API from the browser.
        .layer(CorsLayer::permissive())
        .with_state(Arc::new(App { pool, analyzer }));

    let addr = std::env::var("API_ADDR").unwrap_or_else(|_| "0.0.0.0:8000".into());
    let listener = tokio::net::TcpListener::bind(&addr).await?;
    tracing::info!(addr, "api: listening");
    axum::serve(listener, app).await?;
    Ok(())
}

// ─── Errors ─────────────────────────────────────────────────────────────────

enum ApiError {
    NotFound,
    Unavailable(String),
    Internal(anyhow::Error),
}

impl<E: Into<anyhow::Error>> From<E> for ApiError {
    fn from(err: E) -> Self {
        Self::Internal(err.into())
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        match self {
            Self::NotFound => StatusCode::NOT_FOUND.into_response(),
            Self::Unavailable(reason) => (StatusCode::SERVICE_UNAVAILABLE, reason).into_response(),
            Self::Internal(err) => {
                tracing::error!(?err, "api: request failed");
                StatusCode::INTERNAL_SERVER_ERROR.into_response()
            }
        }
    }
}

type ApiResult<T> = Result<Json<T>, ApiError>;

// ─── Health ─────────────────────────────────────────────────────────────────

/// The frontend switches from mocks to the API only when this answers OK, so check the DB too.
async fn health(State(app): AppState) -> Response {
    match sqlx::query("SELECT 1").execute(&app.pool).await {
        Ok(_) => "OK".into_response(),
        Err(err) => {
            tracing::warn!(?err, "api: health check failed");
            StatusCode::SERVICE_UNAVAILABLE.into_response()
        }
    }
}

// ─── Events ─────────────────────────────────────────────────────────────────

#[derive(Clone, Copy, Deserialize)]
enum Period {
    #[serde(rename = "7d")]
    Week,
    #[serde(rename = "30d")]
    Month,
}

impl Period {
    fn span(self) -> Duration {
        match self {
            Self::Week => Duration::days(7),
            Self::Month => Duration::days(30),
        }
    }
}

#[derive(sqlx::FromRow)]
struct EventRow {
    id: i64,
    title: String,
    text: String,
    source: String,
    link: String,
    published_at: DateTime<Utc>,
    scope: String,
    tone: String,
    impact: i16,
    confidence: f32,
    explanation: String,
    risk_economic: i16,
    risk_political: i16,
    risk_social: i16,
    risk_technological: i16,
    risk_natural: i16,
    advice_action: Option<String>,
    advice_kind: Option<String>,
    advice_urgency: Option<String>,
    analyzed_at: DateTime<Utc>,
    departments: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct NewsEvent {
    id: String,
    title: String,
    text: String,
    source: EventSource,
    published_at: DateTime<Utc>,
    scope: String,
    tone: String,
    risks: Risks,
    impact: i16,
    explanation: String,
    departments: Vec<String>,
    assessment: Assessment,
}

#[derive(Serialize)]
struct EventSource {
    name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    url: Option<String>,
}

#[derive(Serialize)]
struct Risks {
    economic: i16,
    political: i16,
    social: i16,
    technological: i16,
    natural: i16,
}

#[derive(Serialize)]
struct Assessment {
    methods: [&'static str; 1],
    confidence: f32,
}

impl From<&EventRow> for NewsEvent {
    fn from(row: &EventRow) -> Self {
        Self {
            id: row.id.to_string(),
            title: row.title.clone(),
            text: row.text.clone(),
            source: EventSource {
                name: row.source.clone(),
                url: (!row.link.is_empty()).then(|| row.link.clone()),
            },
            published_at: row.published_at,
            scope: row.scope.clone(),
            tone: row.tone.clone(),
            risks: Risks {
                economic: row.risk_economic,
                political: row.risk_political,
                social: row.risk_social,
                technological: row.risk_technological,
                natural: row.risk_natural,
            },
            impact: row.impact,
            explanation: row.explanation.clone(),
            departments: row.departments.clone(),
            assessment: Assessment {
                methods: ["llm"],
                confidence: row.confidence,
            },
        }
    }
}

/// With `id`: that one news, even if irrelevant (result of /api/assess).
/// Without: relevant news published since `from`, optionally for one department.
async fn load_events(
    pool: &PgPool,
    from: DateTime<Utc>,
    department: Option<&str>,
    id: Option<i64>,
) -> sqlx::Result<Vec<EventRow>> {
    sqlx::query_as(
        "SELECT n.id, r.title,
                -- mining.com excerpts and some RSS descriptions carry HTML
                regexp_replace(coalesce(r.description, ''), '<[^>]+>', '', 'g') AS text,
                n.source, r.link, n.published_at, a.scope, a.tone, a.impact, a.confidence,
                a.explanation, a.risk_economic, a.risk_political, a.risk_social,
                a.risk_technological, a.risk_natural, a.advice_action, a.advice_kind,
                a.advice_urgency, a.analyzed_at,
                coalesce(array_agg(nr.department ORDER BY nr.relevance DESC)
                         FILTER (WHERE nr.department IS NOT NULL), '{}') AS departments
         FROM news n
         JOIN rss_news r ON r.news_id = n.id
         JOIN news_analysis a ON a.news_id = n.id
         LEFT JOIN news_relevance nr ON nr.news_id = n.id
         WHERE a.impact IS NOT NULL
           AND CASE WHEN $3::bigint IS NULL THEN
                   a.score > 0
                   AND n.published_at >= $1
                   AND ($2::text IS NULL OR EXISTS (
                       SELECT 1 FROM news_relevance x WHERE x.news_id = n.id AND x.department = $2))
               ELSE n.id = $3 END
         GROUP BY n.id, r.news_id, a.news_id",
    )
    .bind(from)
    .bind(department)
    .bind(id)
    .fetch_all(pool)
    .await
}

#[derive(Deserialize)]
struct EventsQuery {
    period: Period,
    category: Option<String>,
    department: Option<String>,
}

async fn get_events(
    State(app): AppState,
    Query(q): Query<EventsQuery>,
) -> ApiResult<Vec<NewsEvent>> {
    let rows = load_events(
        &app.pool,
        Utc::now() - q.period.span(),
        q.department.as_deref(),
        None,
    )
    .await?;
    let mut events: Vec<NewsEvent> = rows.iter().map(NewsEvent::from).collect();
    if let Some(category) = &q.category {
        events.retain(|e| {
            let r = &e.risks;
            match category.as_str() {
                "economic" => r.economic > 0,
                "political" => r.political > 0,
                "social" => r.social > 0,
                "technological" => r.technological > 0,
                "natural" => r.natural > 0,
                _ => false,
            }
        });
    }
    events.sort_by(|a, b| {
        b.impact
            .abs()
            .cmp(&a.impact.abs())
            .then(b.published_at.cmp(&a.published_at))
    });
    Ok(Json(events))
}

async fn get_event(State(app): AppState, Path(id): Path<String>) -> ApiResult<NewsEvent> {
    let id: i64 = id.parse().map_err(|_| ApiError::NotFound)?;
    let rows = load_events(&app.pool, DateTime::UNIX_EPOCH, None, Some(id)).await?;
    let row = rows.first().ok_or(ApiError::NotFound)?;
    Ok(Json(row.into()))
}

// ─── Indicators (weather in Talas from Open-Meteo) ──────────────────────────

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ExternalIndicator {
    id: &'static str,
    name: &'static str,
    unit: &'static str,
    value: f64,
    previous_value: f64,
    updated_at: DateTime<Utc>,
    contribution: f64,
    departments: &'static [&'static str],
    history: Vec<index::Point>,
}

#[derive(sqlx::FromRow)]
struct WeatherRow {
    at: DateTime<Utc>,
    temperature: f64,
    precipitation: f64,
    wind_gusts: f64,
    river_discharge: Option<f64>,
}

/// Each indicator: which weather column, which forecast hazard tags lower the index, who cares.
struct IndicatorSpec {
    id: &'static str,
    name: &'static str,
    unit: &'static str,
    value: fn(&WeatherRow) -> Option<f64>,
    hazards: &'static [&'static str],
    departments: &'static [&'static str],
}

const INDICATORS: &[IndicatorSpec] = &[
    IndicatorSpec {
        id: "talas-temperature",
        name: "Температура, Талас",
        unit: "°C",
        value: |w| Some(w.temperature),
        hazards: &["extreme_heat", "extreme_cold"],
        departments: &["mine", "safety", "camp", "energy"],
    },
    IndicatorSpec {
        id: "talas-precipitation",
        name: "Осадки, Талас",
        unit: "мм",
        value: |w| Some(w.precipitation),
        hazards: &["heavy_rain", "heavy_snow", "thunderstorm", "hail"],
        departments: &["mine", "procurement", "camp", "construction"],
    },
    IndicatorSpec {
        id: "talas-wind",
        name: "Порывы ветра, Талас",
        unit: "км/ч",
        value: |w| Some(w.wind_gusts),
        hazards: &["strong_wind"],
        departments: &["mine", "safety", "energy"],
    },
    IndicatorSpec {
        id: "talas-river",
        name: "Расход воды в реке, Талас",
        unit: "м³/с",
        value: |w| w.river_discharge,
        hazards: &["flood_risk"],
        departments: &["geotech", "ecology", "energy", "safety"],
    },
];

// Each forecast day with a hazard lowers the index a bit; capped so weather never dominates news.
const HAZARD_DAY_DELTA: f64 = -0.25;
const HAZARD_CAP: f64 = -1.0;

fn round1(value: f64) -> f64 {
    // + 0.0 turns -0.0 into 0.0 so the JSON shows 0
    (value * 10.0).round() / 10.0 + 0.0
}

async fn load_indicators(pool: &PgPool) -> sqlx::Result<Vec<ExternalIndicator>> {
    let latest: Option<(WeatherRow, Vec<String>)> =
        sqlx::query_as::<_, (DateTime<Utc>, f64, f64, f64, Option<f64>, Vec<String>)>(
            "SELECT observed_at, temperature, precipitation, wind_gusts, river_discharge, hazards
         FROM weather_news WHERE location = $1 ORDER BY observed_at DESC LIMIT 1",
        )
        .bind(WEATHER_LOCATION)
        .fetch_optional(pool)
        .await?
        .map(
            |(at, temperature, precipitation, wind_gusts, river_discharge, hazards)| {
                (
                    WeatherRow {
                        at,
                        temperature,
                        precipitation,
                        wind_gusts,
                        river_discharge,
                    },
                    hazards,
                )
            },
        );
    let Some((latest, hazards)) = latest else {
        return Ok(Vec::new());
    };
    // A day earlier, or the oldest row if the collector is younger than a day.
    let previous: WeatherRow = sqlx::query_as(
        "SELECT observed_at AS at, temperature, precipitation, wind_gusts, river_discharge
         FROM weather_news WHERE location = $1
         ORDER BY (observed_at <= $2) DESC, abs(extract(epoch FROM observed_at - $2))
         LIMIT 1",
    )
    .bind(WEATHER_LOCATION)
    .bind(latest.at - Duration::days(1))
    .fetch_one(pool)
    .await?;
    let history: Vec<WeatherRow> = sqlx::query_as(
        "SELECT date_bin('3 hours', observed_at, TIMESTAMPTZ '2000-01-01') AS at,
                avg(temperature) AS temperature, avg(precipitation) AS precipitation,
                avg(wind_gusts) AS wind_gusts, avg(river_discharge) AS river_discharge
         FROM weather_news
         WHERE location = $1 AND observed_at >= $2
         GROUP BY 1 ORDER BY 1",
    )
    .bind(WEATHER_LOCATION)
    .bind(latest.at - Duration::days(7))
    .fetch_all(pool)
    .await?;

    Ok(INDICATORS
        .iter()
        .filter_map(|spec| {
            let value = (spec.value)(&latest)?;
            // hazard tags look like `heavy_rain:2026-12-11`
            let hazard_days = hazards
                .iter()
                .filter(|tag| {
                    spec.hazards
                        .iter()
                        .any(|h| tag.split(':').next() == Some(h))
                })
                .count();
            Some(ExternalIndicator {
                id: spec.id,
                name: spec.name,
                unit: spec.unit,
                value: round1(value),
                previous_value: round1((spec.value)(&previous).unwrap_or(value)),
                updated_at: latest.at,
                contribution: (hazard_days as f64 * HAZARD_DAY_DELTA).max(HAZARD_CAP) + 0.0,
                departments: spec.departments,
                history: history
                    .iter()
                    .filter_map(|w| {
                        Some(index::Point {
                            at: w.at,
                            value: round1((spec.value)(w)?),
                        })
                    })
                    .collect(),
            })
        })
        .collect())
}

async fn get_indicators(State(app): AppState) -> ApiResult<Vec<ExternalIndicator>> {
    Ok(Json(load_indicators(&app.pool).await?))
}

// ─── Index ──────────────────────────────────────────────────────────────────

#[derive(Deserialize)]
struct IndexQuery {
    period: Period,
    department: Option<String>,
}

async fn get_index(
    State(app): AppState,
    Query(q): Query<IndexQuery>,
) -> ApiResult<index::Snapshot> {
    let now = Utc::now();
    let span = q.period.span();
    // Events older than the span still weigh at its start; past a week of decay they are ~0.
    let rows = load_events(
        &app.pool,
        now - span - Duration::days(7),
        q.department.as_deref(),
        None,
    )
    .await?;
    let events: Vec<index::Event> = rows
        .iter()
        .map(|row| index::Event {
            id: row.id.to_string(),
            label: row.title.clone(),
            impact: f64::from(row.impact),
            scope: row.scope.clone(),
            confidence: f64::from(row.confidence),
            published_at: row.published_at,
        })
        .collect();
    let indicators = load_indicators(&app.pool)
        .await?
        .into_iter()
        .filter(|i| {
            q.department
                .as_deref()
                .is_none_or(|d| i.departments.contains(&d))
        })
        .map(|i| index::Contribution {
            kind: "indicator",
            ref_id: i.id.into(),
            label: i.name.into(),
            delta: i.contribution,
        })
        .collect();
    let step = match q.period {
        Period::Week => Duration::hours(3),
        Period::Month => Duration::hours(12),
    };
    Ok(Json(index::snapshot(&events, indicators, span, step, now)))
}

// ─── Recommendations (the analyzer's advice on strong events) ───────────────

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Recommendation {
    id: String,
    title: String,
    rationale: String,
    kind: String,
    urgency: String,
    departments: Vec<String>,
    event_ids: Vec<String>,
    created_at: DateTime<Utc>,
    valid_until: DateTime<Utc>,
    generated_by: &'static str,
    confidence: f32,
}

fn urgency_rank(urgency: &str) -> u8 {
    match urgency {
        "now" => 0,
        "today" => 1,
        _ => 2,
    }
}

async fn load_recommendations(
    pool: &PgPool,
    department: Option<&str>,
) -> sqlx::Result<Vec<Recommendation>> {
    let now = Utc::now();
    let rows = load_events(pool, now - Duration::days(14), department, None).await?;
    let mut recommendations: Vec<(i16, Recommendation)> = rows
        .into_iter()
        .filter_map(|row| {
            let (Some(title), Some(kind), Some(urgency)) =
                (row.advice_action, row.advice_kind, row.advice_urgency)
            else {
                return None;
            };
            // Advice is tied to the news date, not to when it was (re)analyzed.
            let valid_until = row.published_at
                + match urgency.as_str() {
                    "now" => Duration::days(1),
                    "today" => Duration::days(2),
                    _ => Duration::days(8),
                };
            (valid_until > now).then(|| {
                (
                    row.impact,
                    Recommendation {
                        id: format!("rec-{}", row.id),
                        title,
                        rationale: row.explanation,
                        kind,
                        urgency,
                        departments: row.departments,
                        event_ids: vec![row.id.to_string()],
                        created_at: row.analyzed_at,
                        valid_until,
                        generated_by: "llm",
                        confidence: row.confidence,
                    },
                )
            })
        })
        .collect();
    recommendations.sort_by(|(ia, a), (ib, b)| {
        urgency_rank(&a.urgency)
            .cmp(&urgency_rank(&b.urgency))
            .then(ib.abs().cmp(&ia.abs()))
    });
    Ok(recommendations.into_iter().map(|(_, r)| r).collect())
}

#[derive(Deserialize)]
struct RecommendationsQuery {
    department: Option<String>,
}

async fn get_recommendations(
    State(app): AppState,
    Query(q): Query<RecommendationsQuery>,
) -> ApiResult<Vec<Recommendation>> {
    Ok(Json(
        load_recommendations(&app.pool, q.department.as_deref()).await?,
    ))
}

// ─── Pipeline status ────────────────────────────────────────────────────────

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PipelineStatus {
    at: DateTime<Utc>,
    collected: i64,
    relevant: i64,
    assessed: i64,
    recommendations: usize,
    llm_available: bool,
    sources: Vec<PipelineSource>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PipelineSource {
    id: String,
    name: String,
    kind: &'static str,
    status: &'static str,
    last_fetch_at: DateTime<Utc>,
    items_today: i64,
}

async fn get_pipeline(State(app): AppState) -> ApiResult<PipelineStatus> {
    let now = Utc::now();
    let day_ago = now - Duration::days(1);
    let (collected, relevant, assessed): (i64, i64, i64) = sqlx::query_as(
        "SELECT count(*) FILTER (WHERE n.created_at >= $1),
                count(*) FILTER (WHERE a.analyzed_at >= $1 AND a.score > 0 AND a.impact IS NOT NULL),
                count(*) FILTER (WHERE a.analyzed_at >= $1 AND a.impact IS NOT NULL)
         FROM news n LEFT JOIN news_analysis a ON a.news_id = n.id
         WHERE n.type <> 'manual'",
    )
    .bind(day_ago)
    .fetch_one(&app.pool)
    .await?;
    // No fetch log yet: the newest stored item stands in for the last fetch.
    let sources: Vec<(String, String, DateTime<Utc>, i64)> = sqlx::query_as(
        "SELECT source, type, max(created_at), count(*) FILTER (WHERE created_at >= $1)
         FROM news WHERE type <> 'manual' GROUP BY source, type ORDER BY source",
    )
    .bind(day_ago)
    .fetch_all(&app.pool)
    .await?;
    let recommendations = load_recommendations(&app.pool, None).await?.len();
    Ok(Json(PipelineStatus {
        at: now,
        collected,
        relevant,
        assessed,
        recommendations,
        llm_available: app.analyzer.is_some(),
        sources: sources
            .into_iter()
            .map(|(source, kind, last, items_today)| {
                let age = now - last;
                PipelineSource {
                    name: match source.as_str() {
                        "kaktus.media" => "Kaktus.media".into(),
                        "economist.kg" => "Economist.kg".into(),
                        "mining.com" => "Mining.com".into(),
                        "open-meteo" => "Open-Meteo: Талас".into(),
                        other => other.into(),
                    },
                    id: source,
                    kind: if kind == "weather" { "weather" } else { "news" },
                    // generous: quiet feeds may publish nothing for hours
                    status: if age < Duration::hours(6) {
                        "ok"
                    } else if age < Duration::days(1) {
                        "delayed"
                    } else {
                        "down"
                    },
                    last_fetch_at: last,
                    items_today,
                }
            })
            .collect(),
    }))
}

// ─── Assess: news in, event out ─────────────────────────────────────────────

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct AssessRequest {
    title: String,
    text: String,
    source: Option<String>,
    published_at: Option<DateTime<Utc>>,
}

/// Stores the news, so a successful assessment immediately moves the index and the feed.
async fn assess(State(app): AppState, Json(req): Json<AssessRequest>) -> ApiResult<NewsEvent> {
    let Some(analyzer) = &app.analyzer else {
        return Err(ApiError::Unavailable("LLM недоступна".into()));
    };
    let mut tx = app.pool.begin().await?;
    let news_id: i64 = sqlx::query_scalar(
        "INSERT INTO news (type, source, published_at) VALUES ('manual', $1, $2) RETURNING id",
    )
    .bind(req.source.as_deref().unwrap_or("Введено вручную"))
    .bind(req.published_at.unwrap_or_else(Utc::now))
    .fetch_one(&mut *tx)
    .await?;
    // rss_news holds title and text for any text news; the batch analyzer retries it if this call fails.
    sqlx::query(
        "INSERT INTO rss_news (news_id, guid, title, link, description) VALUES ($1, $2, $3, '', $4)",
    )
    .bind(news_id)
    .bind(format!("manual:{news_id}"))
    .bind(&req.title)
    .bind(&req.text)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;

    let (result, _) = analyzer
        .analyze(&format!("{}\n\n{}", req.title, req.text))
        .await
        .map_err(|err| ApiError::Unavailable(format!("LLM недоступна: {err:#}")))?;
    analyzer::save(&app.pool, news_id, &result).await?;
    if let Err(err) = result {
        return Err(ApiError::Unavailable(format!(
            "Модель вернула некорректную оценку: {err:#}"
        )));
    }
    let rows = load_events(&app.pool, DateTime::UNIX_EPOCH, None, Some(news_id)).await?;
    let row = rows.first().context("assessed news not found")?;
    Ok(Json(row.into()))
}
