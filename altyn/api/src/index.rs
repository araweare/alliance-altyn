//! Impact index −5…+5 from assessed events and external indicators.
//!
//! Event weight = scope weight × confidence × exponential decay (half-life 36 h).
//! Event contribution = impact × weight / (baseline + Σ weights): the baseline keeps the index
//! near zero when there are few events. Indicator contributions are added as is.
//! The sum of all contributions is the index value (before clamping to ±5).

use chrono::{DateTime, Duration, Utc};
use serde::Serialize;

const HALF_LIFE_HOURS: f64 = 36.0;
const BASELINE_WEIGHT: f64 = 1.0;

pub struct Event {
    pub id: String,
    pub label: String,
    pub impact: f64,
    pub scope: String,
    pub confidence: f64,
    pub published_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Contribution {
    pub kind: &'static str,
    pub ref_id: String,
    pub label: String,
    pub delta: f64,
}

#[derive(Debug, Serialize)]
pub struct Point {
    pub at: DateTime<Utc>,
    pub value: f64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub at: DateTime<Utc>,
    pub value: f64,
    pub level: &'static str,
    pub change24h: f64,
    pub change7d: f64,
    pub history: Vec<Point>,
    pub contributions: Vec<Contribution>,
}

fn weight_at(event: &Event, at: DateTime<Utc>) -> f64 {
    let age_hours = (at - event.published_at).num_seconds() as f64 / 3600.0;
    if age_hours < 0.0 || event.impact == 0.0 {
        return 0.0;
    }
    // Local events hit the mine directly, global ones are diluted.
    let scope = match event.scope.as_str() {
        "local" => 1.5,
        "national" => 1.0,
        _ => 0.8,
    };
    scope * event.confidence * 0.5_f64.powf(age_hours / HALF_LIFE_HOURS)
}

fn event_contributions(events: &[Event], at: DateTime<Utc>) -> Vec<Contribution> {
    let weights: Vec<f64> = events.iter().map(|e| weight_at(e, at)).collect();
    let total = BASELINE_WEIGHT + weights.iter().sum::<f64>();
    events
        .iter()
        .zip(weights)
        .filter(|(_, w)| *w > 0.0)
        .map(|(event, w)| Contribution {
            kind: "event",
            ref_id: event.id.clone(),
            label: event.label.clone(),
            delta: event.impact * w / total,
        })
        .collect()
}

fn value_at(events: &[Event], indicators_part: f64, at: DateTime<Utc>) -> f64 {
    let events_part: f64 = event_contributions(events, at)
        .iter()
        .map(|c| c.delta)
        .sum();
    (events_part + indicators_part).clamp(-5.0, 5.0)
}

fn round(value: f64) -> f64 {
    // + 0.0 turns -0.0 into 0.0 so the JSON shows 0
    (value * 100.0).round() / 100.0 + 0.0
}

pub fn level_of(value: f64) -> &'static str {
    if value >= 1.0 {
        "favorable"
    } else if value > -1.0 {
        "calm"
    } else if value > -2.5 {
        "attention"
    } else {
        "reaction"
    }
}

pub fn snapshot(
    events: &[Event],
    indicators: Vec<Contribution>,
    span: Duration,
    step: Duration,
    now: DateTime<Utc>,
) -> Snapshot {
    let indicators_part: f64 = indicators.iter().map(|c| c.delta).sum();

    let mut history = Vec::new();
    let mut at = now - span;
    while at < now {
        history.push(Point {
            at,
            value: round(value_at(events, indicators_part, at)),
        });
        at += step;
    }

    let mut contributions: Vec<Contribution> = event_contributions(events, now)
        .into_iter()
        .chain(indicators)
        .map(|c| Contribution {
            delta: round(c.delta),
            ..c
        })
        .filter(|c| c.delta != 0.0)
        .collect();
    contributions.sort_by(|a, b| b.delta.abs().total_cmp(&a.delta.abs()));

    let value = round(value_at(events, indicators_part, now));
    history.push(Point { at: now, value });

    Snapshot {
        at: now,
        value,
        level: level_of(value),
        change24h: round(value - value_at(events, indicators_part, now - Duration::days(1))),
        change7d: round(value - value_at(events, indicators_part, now - Duration::days(7))),
        history,
        contributions,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn event(impact: f64, scope: &str, hours_ago: i64, now: DateTime<Utc>) -> Event {
        Event {
            id: format!("{impact}{scope}{hours_ago}"),
            label: "x".into(),
            impact,
            scope: scope.into(),
            confidence: 1.0,
            published_at: now - Duration::hours(hours_ago),
        }
    }

    #[test]
    fn empty_index_is_calm_zero() {
        let now = Utc::now();
        let s = snapshot(&[], vec![], Duration::days(7), Duration::hours(3), now);
        assert_eq!(s.value, 0.0);
        assert_eq!(s.level, "calm");
        assert_eq!(s.history.len(), 7 * 8 + 1);
        assert!(s.contributions.is_empty());
    }

    #[test]
    fn fresh_local_event_moves_index() {
        let now = Utc::now();
        // weight 1.5 → −4 × 1.5 / (1 + 1.5)
        let s = snapshot(
            &[event(-4.0, "local", 0, now)],
            vec![],
            Duration::days(7),
            Duration::hours(3),
            now,
        );
        assert_eq!(s.value, -2.4);
        assert_eq!(s.level, "attention");
        assert_eq!(s.change24h, -2.4);
    }

    #[test]
    fn contributions_sum_to_value_and_decay() {
        let now = Utc::now();
        let events = [
            event(-3.0, "national", 36, now),
            event(2.0, "global", 1, now),
        ];
        let indicator = Contribution {
            kind: "indicator",
            ref_id: "t".into(),
            label: "t".into(),
            delta: -0.5,
        };
        let s = snapshot(
            &events,
            vec![indicator],
            Duration::days(7),
            Duration::hours(3),
            now,
        );
        let sum: f64 = s.contributions.iter().map(|c| c.delta).sum();
        assert!((sum - s.value).abs() < 0.02, "{sum} vs {}", s.value);
        // older event at half weight is weaker than its raw impact suggests
        let old = s
            .contributions
            .iter()
            .find(|c| c.ref_id == events[0].id)
            .unwrap();
        assert!(old.delta > -1.0);
    }

    #[test]
    fn future_events_do_not_count() {
        let now = Utc::now();
        let s = snapshot(
            &[event(-5.0, "local", -2, now)],
            vec![],
            Duration::days(7),
            Duration::hours(3),
            now,
        );
        assert_eq!(s.value, 0.0);
    }
}
