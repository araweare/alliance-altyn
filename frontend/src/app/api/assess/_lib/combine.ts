import type {
  AssessResult,
  DepartmentId,
  ImpactScore,
  NewsEvent,
  RiskCategory,
  RiskLevel,
} from '@/shared/api';

/** Насколько модель может сдвинуть балл, который поставили правила */
const MAX_SHIFT = 1;
/** Что модель может поставить сама, без подтверждения правил: ±4 и ±5 только вместе с ними */
const MAX_ALONE = 3;
const MAX_RISK_ALONE = 4;
/** Категория, которой правила в знакомой теме не увидели, остаётся второстепенной */
const MAX_EXTRA_RISK = 2;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const strongest = (event: NewsEvent) => Math.max(...Object.values(event.risks));
const isRelevant = (event: NewsEvent) => event.impact !== 0 || strongest(event) > 0;

function combineImpact(rules: NewsEvent, llm: NewsEvent) {
  // Темы нет или не видно, куда она движется: слово за моделью, но без крайних оценок
  if (rules.impact === 0) return clamp(llm.impact, -MAX_ALONE, MAX_ALONE);
  return clamp(llm.impact, rules.impact - MAX_SHIFT, rules.impact + MAX_SHIFT);
}

function combineRisk(ruleLevel: number, llmLevel: number, isKnownTopic: boolean) {
  if (ruleLevel > 0) return clamp(llmLevel, ruleLevel - MAX_SHIFT, ruleLevel + MAX_SHIFT);
  return Math.min(llmLevel, isKnownTopic ? MAX_EXTRA_RISK : MAX_RISK_ALONE);
}

/** Уверенность — это согласие двух независимых оценок, а не то, что модель говорит о себе */
function combineConfidence(rules: NewsEvent, llm: NewsEvent) {
  const isKnown = isRelevant(rules);
  if (isKnown !== isRelevant(llm)) return isKnown ? 0.5 : 0.6;
  const gap = Math.abs(rules.impact - llm.impact);
  if (gap <= 1) return 0.9;
  return gap === 2 ? 0.75 : 0.5;
}

/**
 * Итоговая оценка: основа — наши правила, модель уточняет.
 * Правила редко ошибаются, но узнают не всё, модель читает смысл, но её ответ нельзя проверить.
 * Поэтому модель дополняет пропуски и сдвигает балл, а перечеркнуть правила не может.
 */
export function combine(rules: NewsEvent, llm: AssessResult): AssessResult {
  const isKnown = isRelevant(rules);
  const assessment = {
    methods: ['rules' as const, 'llm' as const],
    confidence: combineConfidence(rules, llm),
    model: llm.assessment.model,
  };
  if (!isKnown && !isRelevant(llm)) return { ...rules, assessment };

  const impact = combineImpact(rules, llm) as ImpactScore;
  const risks = Object.fromEntries(
    (Object.keys(rules.risks) as RiskCategory[]).map((category) => [
      category,
      clamp(combineRisk(rules.risks[category], llm.risks[category], isKnown), 0, 5) as RiskLevel,
    ]),
  ) as Record<RiskCategory, RiskLevel>;
  const departments: DepartmentId[] = [...new Set([...rules.departments, ...llm.departments])];

  return {
    ...rules,
    scope: rules.scope === 'local' ? 'local' : llm.scope,
    tone: impact > 0 ? 'positive' : impact < 0 ? 'negative' : 'neutral',
    risks,
    impact,
    explanation:
      !isKnown || Math.sign(impact) === Math.sign(llm.impact) ? llm.explanation : rules.explanation,
    departments,
    assessment,
  };
}
