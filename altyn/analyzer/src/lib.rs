//! Event assessment via DeepSeek: the worker runs it in batch over collected news,
//! the API runs it on a single news submitted from the frontend.

use anyhow::{Context, anyhow, bail, ensure};
use serde::Deserialize;
use serde_json::json;
use sqlx::PgPool;

const API_URL: &str = "https://api.deepseek.com/chat/completions";
const MODEL: &str = "deepseek-flash";
const BATCH: i64 = 50;
// temperature 0 makes retries mostly repeat the same bad output, so give up early.
const MAX_ATTEMPTS: i16 = 3;

/// (id stored in DB and used by the frontend, name, responsibilities). Order and text are part of the cached prompt prefix.
const DEPARTMENTS: &[(&str, &str, &str)] = &[
    (
        "mine",
        "Рудник (карьер и подземная добыча)",
        "добыча руды открытым и подземным способом, буровзрывные работы, работа горной техники",
    ),
    (
        "plant",
        "Золотоизвлекательная фабрика (ЗИФ)",
        "переработка руды, извлечение золота, выпуск готовой продукции",
    ),
    (
        "energy",
        "Энергетика и ГЭС",
        "электроснабжение рудника и фабрики, собственная малая ГЭС, работа с энергосистемой страны",
    ),
    (
        "assets",
        "Дирекция по техническому состоянию активов",
        "обслуживание и ремонт оборудования, запчасти, плановые остановки",
    ),
    (
        "geotech",
        "Геотехническая служба",
        "устойчивость бортов карьера, хвостохранилища, геологический контроль",
    ),
    (
        "construction",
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
        "gr-pr",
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
        "analytics",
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
Тебе дают заголовок и текст новости. Оцени, как она касается компании в целом и каждого подразделения.

Подразделения (id — название: чем занимается):
{departments}
Категории риска показывают силу и область влияния, знака у них нет:
- economic — цены, курсы валют, налоги, пошлины, ставки, стоимость ресурсов, рынок золота, поставки и их стоимость.
- political — законодательство и регулирование отрасли, лицензирование, требования государственных органов, международные отношения, внешнеторговые ограничения.
- social — местные сообщества, общественное мнение о горной отрасли, рынок труда, зарплаты, миграция, социальные инициативы в регионе.
- technological — оборудование, запчасти, электроснабжение, связь, дороги и перевалы, новые технологии, кибербезопасность, ПО.
- natural — землетрясения, сели, оползни, паводки, засуха, маловодье, сильные морозы, снегопады, эпидемии.
Шкала внутри категории: 0 — не касается компании; 1–2 — касается отрасли или региона в целом, прямого влияния на работу нет; 3 — заметно влияет на одно или несколько подразделений, требует внимания; 4 — серьёзно влияет на работу или затраты, нужна реакция руководства; 5 — может остановить работу или изменить планы компании.

Ответь только JSON такого вида:
{"score": 6, "impact": -3, "tone": "negative", "scope": "national", "confidence": 0.8, "risks": {"economic": 4, "political": 0, "social": 0, "technological": 1, "natural": 0}, "explanation": "Одно-два коротких предложения.", "departments": [{"id": "procurement", "relevance": 7, "reason": "Одно короткое предложение."}], "recommendation": {"action": "Действие в повелительном наклонении.", "kind": "prepare", "urgency": "week"}}

Правила:
- score — общая значимость новости для компании, целое 0–10: 0 — не касается компании, 3 — фоновая информация, 6 — стоит учесть в работе, 10 — требует немедленной реакции руководства.
- impact — хорошо это для компании или плохо, целое от -5 до 5: минус — риск, плюс — возможность, 0 — не влияет. Модуль impact примерно равен самой высокой категории риска.
- tone — тон события для компании: positive, neutral или negative, согласуй со знаком impact.
- scope — где происходит событие: local — Таласская область, рудник, дорога Бишкек — Талас; national — Кыргызстан; global — мир.
- confidence — уверенность в оценке от 0 до 1: ниже, если в тексте мало фактов.
- risks — все пять категорий, целые 0–5 по шкале выше.
- explanation — одно-два коротких предложения на русском: почему такая оценка и чем событие важно компании.
- departments — только подразделения, которых новость касается напрямую; остальные не включай. Косвенная или теоретическая связь («может косвенно влиять», «теоретически пригодится», общий фон по стране или отрасли) — не повод включать подразделение.
- id — строго из списка выше.
- relevance — насколько новость касается подразделения, целое 1–10.
- reason — одно короткое предложение на русском: чем новость важна этому подразделению.
- recommendation — одно конкретное действие для руководства, только если модуль impact 3 и больше, иначе null. action — в повелительном наклонении, например «Перенести отправку груза в Бишкек». kind: avoid — не делать, prepare — подготовиться, opportunity — воспользоваться, check — проверить. urgency: now — в ближайшие часы, today — сегодня, week — на этой неделе.
- Новость, которая не касается компании (спорт, шоу-бизнес, открытие ресторана), получает score 0, impact 0, все риски 0, tone neutral, пустой departments и recommendation null."#;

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
pub struct Usage {
    pub prompt_cache_hit_tokens: u64,
    pub prompt_cache_miss_tokens: u64,
    pub completion_tokens: u64,
}

#[derive(Debug, PartialEq, Deserialize)]
pub struct Analysis {
    pub score: u8,
    pub impact: i8,
    pub tone: String,
    pub scope: String,
    pub confidence: f32,
    pub risks: Risks,
    pub explanation: String,
    pub departments: Vec<Relevance>,
    pub recommendation: Option<Advice>,
}

#[derive(Debug, Default, PartialEq, Deserialize)]
pub struct Risks {
    pub economic: u8,
    pub political: u8,
    pub social: u8,
    pub technological: u8,
    pub natural: u8,
}

#[derive(Debug, PartialEq, Deserialize)]
pub struct Relevance {
    pub id: String,
    pub relevance: u8,
    pub reason: String,
}

#[derive(Debug, PartialEq, Deserialize)]
pub struct Advice {
    pub action: String,
    pub kind: String,
    pub urgency: String,
}

pub struct Analyzer {
    http: reqwest::Client,
    api_key: String,
    system_prompt: String,
}

impl Analyzer {
    pub fn new(http: reqwest::Client, api_key: String) -> Self {
        let departments: String = DEPARTMENTS
            .iter()
            .map(|(id, name, duties)| format!("- {id} — {name}: {duties}\n"))
            .collect();
        Self {
            http,
            api_key,
            system_prompt: PROMPT.replace("{departments}", &departments),
        }
    }

    /// Outer error: transport/API failure (bad key, no balance, outage), worth retrying later.
    /// Inner error: the model answered but the output is unusable.
    pub async fn analyze(&self, text: &str) -> anyhow::Result<(anyhow::Result<Analysis>, Usage)> {
        let response = self
            .http
            .post(API_URL)
            .bearer_auth(&self.api_key)
            .json(&json!({
                "model": MODEL,
                "messages": [
                    {"role": "system", "content": self.system_prompt},
                    {"role": "user", "content": text},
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
        Ok((result, completion.usage))
    }
}

/// Stores the outcome of one attempt; a success replaces any earlier analysis of the news.
pub async fn save(
    pool: &PgPool,
    news_id: i64,
    result: &anyhow::Result<Analysis>,
) -> anyhow::Result<()> {
    let ok = result.as_ref().ok();
    let error = result.as_ref().err().map(|err| format!("{err:#}"));
    let advice = ok.and_then(|a| a.recommendation.as_ref());
    let mut tx = pool.begin().await?;
    sqlx::query(
        "INSERT INTO news_analysis (news_id, score, model, attempts, error, tone, impact, scope,
             confidence, explanation, risk_economic, risk_political, risk_social,
             risk_technological, risk_natural, advice_action, advice_kind, advice_urgency)
         VALUES ($1, $2, $3, 1, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
         ON CONFLICT (news_id) DO UPDATE SET
             score = EXCLUDED.score,
             model = EXCLUDED.model,
             attempts = news_analysis.attempts + 1,
             error = EXCLUDED.error,
             tone = EXCLUDED.tone,
             impact = EXCLUDED.impact,
             scope = EXCLUDED.scope,
             confidence = EXCLUDED.confidence,
             explanation = EXCLUDED.explanation,
             risk_economic = EXCLUDED.risk_economic,
             risk_political = EXCLUDED.risk_political,
             risk_social = EXCLUDED.risk_social,
             risk_technological = EXCLUDED.risk_technological,
             risk_natural = EXCLUDED.risk_natural,
             advice_action = EXCLUDED.advice_action,
             advice_kind = EXCLUDED.advice_kind,
             advice_urgency = EXCLUDED.advice_urgency,
             analyzed_at = now()",
    )
    .bind(news_id)
    .bind(ok.map(|a| i16::from(a.score)))
    .bind(MODEL)
    .bind(error)
    .bind(ok.map(|a| a.tone.as_str()))
    .bind(ok.map(|a| i16::from(a.impact)))
    .bind(ok.map(|a| a.scope.as_str()))
    .bind(ok.map(|a| a.confidence))
    .bind(ok.map(|a| a.explanation.as_str()))
    .bind(ok.map(|a| i16::from(a.risks.economic)))
    .bind(ok.map(|a| i16::from(a.risks.political)))
    .bind(ok.map(|a| i16::from(a.risks.social)))
    .bind(ok.map(|a| i16::from(a.risks.technological)))
    .bind(ok.map(|a| i16::from(a.risks.natural)))
    .bind(advice.map(|a| a.action.as_str()))
    .bind(advice.map(|a| a.kind.as_str()))
    .bind(advice.map(|a| a.urgency.as_str()))
    .execute(&mut *tx)
    .await?;
    if let Some(analysis) = ok {
        // Re-analysis must not mix departments from the previous run.
        sqlx::query("DELETE FROM news_relevance WHERE news_id = $1")
            .bind(news_id)
            .execute(&mut *tx)
            .await?;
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
    }
    tx.commit().await?;
    Ok(())
}

/// Analyzes all pending news once, then returns.
pub async fn run(pool: &PgPool, analyzer: &Analyzer) -> anyhow::Result<()> {
    // Each poll takes one page; failed news drop out after MAX_ATTEMPTS, so this terminates.
    while poll(pool, analyzer).await? > 0 {}
    Ok(())
}

/// Transport/API errors abort the poll without burning attempts;
/// only bad model output counts as a failed attempt. Returns processed count.
async fn poll(pool: &PgPool, analyzer: &Analyzer) -> anyhow::Result<usize> {
    // impact IS NULL: never analyzed successfully, including rows left by the old prompt.
    let pending: Vec<(i64, String)> = sqlx::query_as(
        "SELECT r.news_id, r.title || E'\\n\\n' || r.description
         FROM rss_news r
         JOIN news n ON n.id = r.news_id
         LEFT JOIN news_analysis a ON a.news_id = r.news_id
         WHERE r.description <> ''
           AND (a.news_id IS NULL OR (a.impact IS NULL AND a.attempts < $1))
         ORDER BY n.published_at DESC
         LIMIT $2",
    )
    .bind(MAX_ATTEMPTS)
    .bind(BATCH)
    .fetch_all(pool)
    .await?;

    let (mut analyzed, mut failed) = (0, 0);
    let (mut cache_hit, mut cache_miss, mut output) = (0, 0, 0);
    for (news_id, text) in pending {
        let (result, usage) = analyzer.analyze(&text).await?;
        cache_hit += usage.prompt_cache_hit_tokens;
        cache_miss += usage.prompt_cache_miss_tokens;
        output += usage.completion_tokens;
        match &result {
            Ok(_) => analyzed += 1,
            Err(err) => {
                tracing::warn!(news_id, ?err, "analyzer: bad model output");
                failed += 1;
            }
        }
        save(pool, news_id, &result).await?;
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
    // Irrelevant news must not move the index or leave relevance rows, whatever else the model said.
    if analysis.score == 0 {
        analysis.impact = 0;
        analysis.tone = "neutral".into();
        analysis.risks = Risks::default();
        analysis.departments.clear();
        analysis.recommendation = None;
    }
    ensure!(
        analysis.score <= 10,
        "score {} out of range",
        analysis.score
    );
    ensure!(
        (-5..=5).contains(&analysis.impact),
        "impact {} out of range",
        analysis.impact
    );
    ensure!(
        matches!(analysis.tone.as_str(), "positive" | "neutral" | "negative"),
        "tone {:?}",
        analysis.tone
    );
    ensure!(
        matches!(analysis.scope.as_str(), "local" | "national" | "global"),
        "scope {:?}",
        analysis.scope
    );
    ensure!(
        (0.0..=1.0).contains(&analysis.confidence),
        "confidence {} out of range",
        analysis.confidence
    );
    let r = &analysis.risks;
    for level in [
        r.economic,
        r.political,
        r.social,
        r.technological,
        r.natural,
    ] {
        ensure!(level <= 5, "risk {level} out of range");
    }
    ensure!(!analysis.explanation.trim().is_empty(), "empty explanation");
    if let Some(advice) = &analysis.recommendation {
        ensure!(!advice.action.trim().is_empty(), "empty recommendation");
        ensure!(
            matches!(
                advice.kind.as_str(),
                "avoid" | "prepare" | "opportunity" | "check"
            ),
            "recommendation kind {:?}",
            advice.kind
        );
        ensure!(
            matches!(advice.urgency.as_str(), "now" | "today" | "week"),
            "recommendation urgency {:?}",
            advice.urgency
        );
    }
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

    const VALID: &str = r#" {"score": 6, "impact": -3, "tone": "negative", "scope": "local", "confidence": 0.7,
        "risks": {"economic": 3, "political": 0, "social": 0, "technological": 2, "natural": 0},
        "explanation": "Налоги растут.",
        "departments": [{"id": "finance", "relevance": 8, "reason": "Налоги."}],
        "recommendation": {"action": "Пересчитать бюджет.", "kind": "prepare", "urgency": "week"}} "#;

    #[test]
    fn parses_valid_response() {
        assert_eq!(
            parse_response(VALID).unwrap(),
            Analysis {
                score: 6,
                impact: -3,
                tone: "negative".into(),
                scope: "local".into(),
                confidence: 0.7,
                risks: Risks {
                    economic: 3,
                    technological: 2,
                    ..Risks::default()
                },
                explanation: "Налоги растут.".into(),
                departments: vec![Relevance {
                    id: "finance".into(),
                    relevance: 8,
                    reason: "Налоги.".into(),
                }],
                recommendation: Some(Advice {
                    action: "Пересчитать бюджет.".into(),
                    kind: "prepare".into(),
                    urgency: "week".into(),
                }),
            }
        );
    }

    #[test]
    fn zeroes_irrelevant_news() {
        let content = VALID.replace(r#""score": 6"#, r#""score": 0"#);
        let analysis = parse_response(&content).unwrap();
        assert_eq!(analysis.impact, 0);
        assert_eq!(analysis.tone, "neutral");
        assert_eq!(analysis.risks, Risks::default());
        assert!(analysis.departments.is_empty());
        assert!(analysis.recommendation.is_none());
    }

    #[test]
    fn accepts_null_recommendation() {
        let content = VALID.replace(
            r#"{"action": "Пересчитать бюджет.", "kind": "prepare", "urgency": "week"}"#,
            "null",
        );
        assert!(parse_response(&content).unwrap().recommendation.is_none());
    }

    #[test]
    fn rejects_invalid_responses() {
        for (from, to) in [
            (r#""score": 6"#, r#""score": 11"#),
            (r#""impact": -3"#, r#""impact": -6"#),
            (r#""tone": "negative""#, r#""tone": "bad""#),
            (r#""scope": "local""#, r#""scope": "city""#),
            (r#""confidence": 0.7"#, r#""confidence": 1.5"#),
            (r#""economic": 3"#, r#""economic": 6"#),
            (
                r#""explanation": "Налоги растут.""#,
                r#""explanation": " ""#,
            ),
            (r#""kind": "prepare""#, r#""kind": "wait""#),
            (r#""urgency": "week""#, r#""urgency": "year""#),
            (r#""id": "finance""#, r#""id": "marketing""#),
            (r#""relevance": 8"#, r#""relevance": 0"#),
            (
                r#"{"id": "finance", "relevance": 8, "reason": "Налоги."}"#,
                r#"{"id": "hr", "relevance": 5, "reason": "x"}, {"id": "hr", "relevance": 6, "reason": "y"}"#,
            ),
        ] {
            let content = VALID.replace(from, to);
            assert_ne!(content, VALID, "pattern {from:?} not found");
            assert!(parse_response(&content).is_err(), "accepted {to:?}");
        }
        assert!(parse_response("").is_err());
    }
}
