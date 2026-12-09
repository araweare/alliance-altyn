use anyhow::{Context, anyhow, bail, ensure};
use serde::Deserialize;
use serde_json::json;
use sqlx::PgPool;

const API_URL: &str = "https://api.deepseek.com/chat/completions";
const MODEL: &str = "deepseek-flash";
const BATCH: i64 = 50;
// temperature 0 makes retries mostly repeat the same bad output, so give up early.
const MAX_ATTEMPTS: i16 = 3;

/// (id stored in DB, name, responsibilities). Order and text are part of the cached prompt prefix.
const DEPARTMENTS: &[(&str, &str, &str)] = &[
    (
        "mine",
        "Рудник (карьер и подземная добыча)",
        "добыча руды открытым и подземным способом, буровзрывные работы, работа горной техники",
    ),
    (
        "processing_plant",
        "Золотоизвлекательная фабрика (ЗИФ)",
        "переработка руды, извлечение золота, выпуск готовой продукции",
    ),
    (
        "energy",
        "Энергетика и ГЭС",
        "электроснабжение рудника и фабрики, собственная малая ГЭС, работа с энергосистемой страны",
    ),
    (
        "asset_maintenance",
        "Дирекция по техническому состоянию активов",
        "обслуживание и ремонт оборудования, запчасти, плановые остановки",
    ),
    (
        "geotechnical",
        "Геотехническая служба",
        "устойчивость бортов карьера, хвостохранилища, геологический контроль",
    ),
    (
        "capital_construction",
        "Управление капитального строительства",
        "строительство новых объектов, дороги, инфраструктура рудника",
    ),
    (
        "procurement",
        "Закупки и логистика",
        "закупка оборудования, материалов, продуктов; доставка на рудник",
    ),
    (
        "finance",
        "Финансы и экономика",
        "бюджет, налоги, расчёты, отчётность, продажа золота",
    ),
    (
        "hr",
        "Управление персоналом (HR)",
        "найм, вахтовые графики, обучение, зарплаты, более тысячи сотрудников",
    ),
    (
        "safety",
        "Охрана труда и промышленная безопасность",
        "безопасность сотрудников, проверки, расследование происшествий",
    ),
    (
        "ecology",
        "Экология",
        "соблюдение экологических норм, мониторинг воды и воздуха, рекультивация",
    ),
    (
        "gr_pr",
        "Связи с государством и общественностью (GR и PR)",
        "отношения с правительством, местными властями, жителями Таласской области, СМИ",
    ),
    (
        "security",
        "Служба безопасности",
        "охрана объектов, пропускной режим, защита от хищений",
    ),
    (
        "it",
        "Управление по ИТ и АСУ",
        "корпоративные системы, связь, автоматизация производства",
    ),
    (
        "data_innovation",
        "Управление дата-аналитики, инноваций и методологии",
        "аналитика, цифровые проекты, новые технологии",
    ),
    (
        "medical",
        "Медицинская служба",
        "здоровье сотрудников на вахте, медосмотры, первая помощь",
    ),
    (
        "camp",
        "Вахтовый посёлок и административно-хозяйственная часть",
        "жильё, питание, транспорт сотрудников между Бишкеком, Таласом и рудником",
    ),
    (
        "management",
        "Руководство компании",
        "стратегия, крупные решения, отношения с акционерами",
    ),
];

const PROMPT: &str = r#"Ты аналитик золотодобывающей компании в Кыргызстане: рудник (карьер и подземная добыча) и золотоизвлекательная фабрика в Таласской области, офис в Бишкеке, более тысячи сотрудников работают вахтой.
Тебе дают описание новости. Оцени её значимость для компании в целом и для каждого подразделения.

Подразделения (id — название: чем занимается):
{departments}
Ответь только JSON такого вида:
{"score": 5, "departments": [{"id": "finance", "relevance": 7, "reason": "Одно короткое предложение."}]}

Правила:
- score — общая значимость новости для компании, целое 0–10: 0 — не касается компании, 3 — фоновая информация, 6 — стоит учесть в работе, 10 — требует немедленной реакции руководства.
- departments — только подразделения, которых новость касается напрямую; остальные не включай. Косвенная или теоретическая связь («может косвенно влиять», «теоретически пригодится», общий фон по стране или отрасли) — не повод включать подразделение.
- Если новость не касается компании (score 0), departments — пустой список.
- id — строго из списка выше.
- relevance — насколько новость касается подразделения, целое 1–10.
- reason — одно короткое предложение на русском: чем новость важна этому подразделению."#;

#[derive(Deserialize)]
struct Completion {
    choices: Vec<Choice>,
    usage: Usage,
}

#[derive(Deserialize)]
struct Choice {
    message: Message,
    finish_reason: String,
}

#[derive(Deserialize)]
struct Message {
    content: Option<String>,
}

#[derive(Deserialize)]
struct Usage {
    prompt_cache_hit_tokens: u64,
    prompt_cache_miss_tokens: u64,
    completion_tokens: u64,
}

#[derive(Debug, PartialEq, Deserialize)]
pub struct Analysis {
    pub score: u8,
    pub departments: Vec<Relevance>,
}

#[derive(Debug, PartialEq, Deserialize)]
pub struct Relevance {
    pub id: String,
    pub relevance: u8,
    pub reason: String,
}

/// Analyzes all pending rss news once, then returns.
pub async fn run(pool: &PgPool, http: &reqwest::Client, api_key: &str) -> anyhow::Result<()> {
    let departments: String = DEPARTMENTS
        .iter()
        .map(|(id, name, duties)| format!("- {id} — {name}: {duties}\n"))
        .collect();
    let system_prompt = PROMPT.replace("{departments}", &departments);
    // Each poll takes one page; failed news drop out after MAX_ATTEMPTS, so this terminates.
    while poll(pool, http, api_key, &system_prompt).await? > 0 {}
    Ok(())
}

/// Transport/API errors abort the poll without burning attempts (bad key, no balance, outage);
/// only bad model output counts as a failed attempt. Returns processed count.
async fn poll(
    pool: &PgPool,
    http: &reqwest::Client,
    api_key: &str,
    system_prompt: &str,
) -> anyhow::Result<usize> {
    let pending: Vec<(i64, String)> = sqlx::query_as(
        "SELECT r.news_id, r.description
         FROM rss_news r
         JOIN news n ON n.id = r.news_id
         LEFT JOIN news_analysis a ON a.news_id = r.news_id
         WHERE r.description <> ''
           AND (a.news_id IS NULL OR (a.score IS NULL AND a.attempts < $1))
         ORDER BY n.published_at DESC
         LIMIT $2",
    )
    .bind(MAX_ATTEMPTS)
    .bind(BATCH)
    .fetch_all(pool)
    .await?;

    let (mut analyzed, mut failed) = (0, 0);
    let (mut cache_hit, mut cache_miss, mut output) = (0, 0, 0);
    for (news_id, description) in pending {
        let response = http
            .post(API_URL)
            .bearer_auth(api_key)
            .json(&json!({
                "model": MODEL,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": description},
                ],
                // thinking is on by default and would multiply output tokens
                "thinking": {"type": "disabled"},
                "response_format": {"type": "json_object"},
                "temperature": 0,
                "max_tokens": 1024,
            }))
            .send()
            .await?;
        let status = response.status();
        if !status.is_success() {
            bail!(
                "deepseek {status}: {}",
                response.text().await.unwrap_or_default()
            );
        }
        let completion: Completion = response.json().await.context("decode completion")?;
        cache_hit += completion.usage.prompt_cache_hit_tokens;
        cache_miss += completion.usage.prompt_cache_miss_tokens;
        output += completion.usage.completion_tokens;
        let choice = completion
            .choices
            .into_iter()
            .next()
            .context("no choices")?;
        let result = match choice.finish_reason.as_str() {
            "stop" => parse_response(choice.message.content.as_deref().unwrap_or_default()),
            "length" | "content_filter" => Err(anyhow!("finish_reason {}", choice.finish_reason)),
            other => bail!("deepseek finish_reason {other}"),
        };

        let (score, error) = match &result {
            Ok(analysis) => (Some(i16::from(analysis.score)), None),
            Err(err) => {
                tracing::warn!(news_id, ?err, "analyzer: bad model output");
                (None, Some(format!("{err:#}")))
            }
        };
        let mut tx = pool.begin().await?;
        sqlx::query(
            "INSERT INTO news_analysis (news_id, score, model, attempts, error)
             VALUES ($1, $2, $3, 1, $4)
             ON CONFLICT (news_id) DO UPDATE SET
                 score = EXCLUDED.score,
                 model = EXCLUDED.model,
                 attempts = news_analysis.attempts + 1,
                 error = EXCLUDED.error,
                 analyzed_at = now()",
        )
        .bind(news_id)
        .bind(score)
        .bind(MODEL)
        .bind(error)
        .execute(&mut *tx)
        .await?;
        if let Ok(analysis) = &result {
            for dep in &analysis.departments {
                sqlx::query(
                    "INSERT INTO news_relevance (news_id, department, relevance, reason)
                     VALUES ($1, $2, $3, $4)",
                )
                .bind(news_id)
                .bind(&dep.id)
                .bind(i16::from(dep.relevance))
                .bind(&dep.reason)
                .execute(&mut *tx)
                .await?;
            }
            analyzed += 1;
        } else {
            failed += 1;
        }
        tx.commit().await?;
    }
    if analyzed + failed > 0 {
        tracing::info!(
            analyzed,
            failed,
            cache_hit,
            cache_miss,
            output,
            "analyzer: poll done"
        );
    }
    Ok(analyzed + failed)
}

/// Parses and validates the model's JSON so nothing out of range reaches the DB.
pub fn parse_response(content: &str) -> anyhow::Result<Analysis> {
    let mut analysis: Analysis =
        serde_json::from_str(content.trim()).context("parse model json")?;
    // Irrelevant news must not leave relevance rows even if the model lists departments.
    if analysis.score == 0 {
        analysis.departments.clear();
    }
    ensure!(
        analysis.score <= 10,
        "score {} out of range",
        analysis.score
    );
    for (i, dep) in analysis.departments.iter().enumerate() {
        ensure!(
            DEPARTMENTS.iter().any(|(id, ..)| *id == dep.id),
            "unknown department {:?}",
            dep.id
        );
        ensure!(
            (1..=10).contains(&dep.relevance),
            "relevance {} out of range for {}",
            dep.relevance,
            dep.id
        );
        ensure!(
            !analysis.departments[..i]
                .iter()
                .any(|prev| prev.id == dep.id),
            "duplicate department {}",
            dep.id
        );
    }
    Ok(analysis)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_valid_response() {
        let content = r#" {"score": 6, "departments": [{"id": "finance", "relevance": 8, "reason": "Налоги."}]} "#;
        assert_eq!(
            parse_response(content).unwrap(),
            Analysis {
                score: 6,
                departments: vec![Relevance {
                    id: "finance".into(),
                    relevance: 8,
                    reason: "Налоги.".into(),
                }],
            }
        );
    }

    #[test]
    fn drops_departments_when_score_zero() {
        let content = r#"{"score": 0, "departments": [{"id": "hr", "relevance": 2, "reason": "x"}]}"#;
        assert!(parse_response(content).unwrap().departments.is_empty());
    }

    #[test]
    fn rejects_invalid_responses() {
        for content in [
            "",
            r#"{"score": 11, "departments": []}"#,
            r#"{"score": 5, "departments": [{"id": "marketing", "relevance": 5, "reason": "x"}]}"#,
            r#"{"score": 5, "departments": [{"id": "hr", "relevance": 0, "reason": "x"}]}"#,
            r#"{"score": 5, "departments": [{"id": "hr", "relevance": 5, "reason": "x"}, {"id": "hr", "relevance": 6, "reason": "y"}]}"#,
        ] {
            assert!(parse_response(content).is_err(), "accepted {content:?}");
        }
    }
}
