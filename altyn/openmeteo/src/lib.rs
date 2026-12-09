use std::time::Duration;

use anyhow::Context;
use chrono::{DateTime, NaiveDate, NaiveDateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::PgPool;

const FORECAST_URL: &str = "https://api.open-meteo.com/v1/forecast";
const FLOOD_URL: &str = "https://flood-api.open-meteo.com/v1/flood";
const SOURCE: &str = "open-meteo";
const NEWS_TYPE: &str = "weather";
const INTERVAL: Duration = Duration::from_secs(30 * 60);
const FORECAST_DAYS: u8 = 7;

pub struct Location {
    pub name: &'static str,
    pub latitude: f64,
    pub longitude: f64,
}

pub const LOCATIONS: &[Location] = &[Location {
    name: "Talas, Kyrgyzstan",
    latitude: 42.5228,
    longitude: 72.2427,
}];

// Hazard thresholds (per forecast day). Heuristic, tune with domain experts.
const HEAVY_RAIN_MM: f64 = 30.0;
const HEAVY_SNOW_CM: f64 = 20.0;
const STRONG_GUSTS_KMH: f64 = 75.0;
const EXTREME_HEAT_C: f64 = 38.0;
const EXTREME_COLD_C: f64 = -25.0;
// Forecast river discharge vs today's: a sharp rise signals flood / mudflow risk.
const FLOOD_DISCHARGE_RATIO: f64 = 2.0;

#[derive(Debug, Deserialize)]
struct ForecastResponse {
    utc_offset_seconds: i64,
    current: Current,
    daily: Daily,
}

#[derive(Debug, Deserialize)]
struct Current {
    // local time without seconds ("2026-12-09T15:15"), which chrono's serde rejects
    time: String,
    temperature_2m: f64,
    precipitation: f64,
    weather_code: i32,
    wind_speed_10m: f64,
    wind_gusts_10m: f64,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Daily {
    pub time: Vec<NaiveDate>,
    pub weather_code: Vec<i32>,
    pub temperature_2m_max: Vec<f64>,
    pub temperature_2m_min: Vec<f64>,
    pub precipitation_sum: Vec<f64>,
    pub snowfall_sum: Vec<f64>,
    pub wind_gusts_10m_max: Vec<f64>,
}

#[derive(Debug, Deserialize)]
struct FloodResponse {
    daily: FloodDaily,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct FloodDaily {
    pub time: Vec<NaiveDate>,
    pub river_discharge: Vec<Option<f64>>,
    pub river_discharge_max: Vec<Option<f64>>,
}

/// Polls every location every 30 minutes forever. Errors are logged, never fatal.
pub async fn run(pool: PgPool, http: reqwest::Client) {
    let mut ticker = tokio::time::interval(INTERVAL);
    loop {
        ticker.tick().await;
        for location in LOCATIONS {
            match poll(&pool, &http, location).await {
                Ok(hazards) => {
                    tracing::info!(location = location.name, ?hazards, "openmeteo: poll done")
                }
                Err(err) => {
                    tracing::error!(location = location.name, ?err, "openmeteo: poll failed")
                }
            }
        }
    }
}

pub async fn poll(
    pool: &PgPool,
    http: &reqwest::Client,
    location: &Location,
) -> anyhow::Result<Vec<String>> {
    let forecast: ForecastResponse = http
        .get(FORECAST_URL)
        .query(&[
            ("latitude", location.latitude.to_string()),
            ("longitude", location.longitude.to_string()),
            (
                "current",
                "temperature_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m".into(),
            ),
            (
                "daily",
                "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,wind_gusts_10m_max"
                    .into(),
            ),
            ("timezone", "Asia/Bishkek".into()),
            ("forecast_days", FORECAST_DAYS.to_string()),
        ])
        .send()
        .await?
        .error_for_status()?
        .json()
        .await
        .context("decode forecast")?;

    // Flood data is a secondary signal; weather is still worth storing without it.
    let flood = match fetch_flood(http, location).await {
        Ok(flood) => Some(flood),
        Err(err) => {
            tracing::warn!(
                location = location.name,
                ?err,
                "openmeteo: flood fetch failed"
            );
            None
        }
    };

    let mut hazards = detect_hazards(&forecast.daily);
    if let Some(flood) = &flood {
        hazards.extend(detect_flood(flood));
    }

    // Open-Meteo reports local time; convert with the offset it returned.
    let local = NaiveDateTime::parse_from_str(&forecast.current.time, "%Y-%m-%dT%H:%M")
        .with_context(|| format!("parse current.time {:?}", forecast.current.time))?;
    let observed_at: DateTime<Utc> =
        (local - chrono::Duration::seconds(forecast.utc_offset_seconds)).and_utc();
    let river_discharge = flood
        .as_ref()
        .and_then(|f| f.river_discharge.first().copied().flatten());
    let forecast_json = serde_json::json!({ "daily": forecast.daily, "flood": flood });

    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM weather_news WHERE location = $1 AND observed_at = $2)",
    )
    .bind(location.name)
    .bind(observed_at)
    .fetch_one(pool)
    .await?;
    if exists {
        return Ok(hazards);
    }

    let mut tx = pool.begin().await?;
    let news_id: i64 = sqlx::query_scalar(
        "INSERT INTO news (type, source, published_at) VALUES ($1, $2, $3) RETURNING id",
    )
    .bind(NEWS_TYPE)
    .bind(SOURCE)
    .bind(observed_at)
    .fetch_one(&mut *tx)
    .await?;
    sqlx::query(
        "INSERT INTO weather_news (news_id, location, latitude, longitude, temperature, precipitation,
             wind_speed, wind_gusts, weather_code, river_discharge, hazards, forecast, observed_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)",
    )
    .bind(news_id)
    .bind(location.name)
    .bind(location.latitude)
    .bind(location.longitude)
    .bind(forecast.current.temperature_2m)
    .bind(forecast.current.precipitation)
    .bind(forecast.current.wind_speed_10m)
    .bind(forecast.current.wind_gusts_10m)
    .bind(forecast.current.weather_code)
    .bind(river_discharge)
    .bind(&hazards)
    .bind(forecast_json)
    .bind(observed_at)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(hazards)
}

async fn fetch_flood(http: &reqwest::Client, location: &Location) -> anyhow::Result<FloodDaily> {
    let resp: FloodResponse = http
        .get(FLOOD_URL)
        .query(&[
            ("latitude", location.latitude.to_string()),
            ("longitude", location.longitude.to_string()),
            ("daily", "river_discharge,river_discharge_max".into()),
            ("forecast_days", FORECAST_DAYS.to_string()),
        ])
        .send()
        .await?
        .error_for_status()?
        .json()
        .await
        .context("decode flood")?;
    Ok(resp.daily)
}

/// Returns tags like `heavy_rain:2026-12-11` for each forecast day crossing a threshold.
pub fn detect_hazards(daily: &Daily) -> Vec<String> {
    let mut hazards = Vec::new();
    for (i, day) in daily.time.iter().enumerate() {
        let code = daily.weather_code[i];
        let mut tag = |kind: &str| hazards.push(format!("{kind}:{day}"));
        // WMO codes: 95 thunderstorm, 96/99 thunderstorm with hail
        if matches!(code, 96 | 99) {
            tag("hail");
        } else if code == 95 {
            tag("thunderstorm");
        }
        if daily.precipitation_sum[i] >= HEAVY_RAIN_MM {
            tag("heavy_rain");
        }
        if daily.snowfall_sum[i] >= HEAVY_SNOW_CM {
            tag("heavy_snow");
        }
        if daily.wind_gusts_10m_max[i] >= STRONG_GUSTS_KMH {
            tag("strong_wind");
        }
        if daily.temperature_2m_max[i] >= EXTREME_HEAT_C {
            tag("extreme_heat");
        }
        if daily.temperature_2m_min[i] <= EXTREME_COLD_C {
            tag("extreme_cold");
        }
    }
    hazards
}

pub fn detect_flood(flood: &FloodDaily) -> Vec<String> {
    let Some(Some(base)) = flood.river_discharge.first() else {
        return Vec::new();
    };
    if *base <= 0.0 {
        return Vec::new();
    }
    flood
        .time
        .iter()
        .zip(&flood.river_discharge_max)
        .filter(|(_, max)| max.is_some_and(|m| m / base >= FLOOD_DISCHARGE_RATIO))
        .map(|(day, _)| format!("flood_risk:{day}"))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn day(s: &str) -> NaiveDate {
        s.parse().unwrap()
    }

    #[test]
    fn detects_weather_hazards() {
        let daily = Daily {
            time: vec![day("2026-12-09"), day("2026-12-10")],
            weather_code: vec![3, 99],
            temperature_2m_max: vec![5.0, 40.0],
            temperature_2m_min: vec![-30.0, 0.0],
            precipitation_sum: vec![0.0, 45.0],
            snowfall_sum: vec![25.0, 0.0],
            wind_gusts_10m_max: vec![20.0, 80.0],
        };
        assert_eq!(
            detect_hazards(&daily),
            vec![
                "heavy_snow:2026-12-09",
                "extreme_cold:2026-12-09",
                "hail:2026-12-10",
                "heavy_rain:2026-12-10",
                "strong_wind:2026-12-10",
                "extreme_heat:2026-12-10",
            ]
        );
    }

    #[test]
    fn detects_flood_risk() {
        let flood = FloodDaily {
            time: vec![day("2026-12-09"), day("2026-12-10"), day("2026-12-11")],
            river_discharge: vec![Some(28.0), Some(30.0), None],
            river_discharge_max: vec![Some(29.0), Some(60.0), None],
        };
        assert_eq!(detect_flood(&flood), vec!["flood_risk:2026-12-10"]);
    }

    #[test]
    fn decodes_forecast_response() {
        let json = r#"{"latitude":42.49,"longitude":72.26,"utc_offset_seconds":21600,"timezone":"Asia/Bishkek",
            "current":{"time":"2026-12-09T15:15","interval":900,"temperature_2m":5.0,"precipitation":0.00,"weather_code":3,"wind_speed_10m":7.2,"wind_gusts_10m":17.6},
            "daily":{"time":["2026-12-09"],"weather_code":[3],"temperature_2m_max":[5.2],"temperature_2m_min":[-1.5],"precipitation_sum":[0.00],"snowfall_sum":[0.00],"wind_gusts_10m_max":[20.9]}}"#;
        let resp: ForecastResponse = serde_json::from_str(json).unwrap();
        assert_eq!(resp.current.time, "2026-12-09T15:15");
        assert_eq!(resp.daily.time, vec![day("2026-12-09")]);
    }
}
