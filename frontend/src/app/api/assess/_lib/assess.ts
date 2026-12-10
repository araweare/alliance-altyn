import { DEPARTMENTS } from '@/entities/department';
import {
  assessByRules,
  type AssessRequest,
  type AssessResult,
  type DepartmentId,
  type EventScope,
  type ImpactScore,
  type RiskCategory,
  type RiskLevel,
  type Tone,
} from '@/shared/api';

import { combine } from './combine';
import { callGemini, GeminiError } from './gemini';

/**
 * Сначала облегчённая модель: отвечает за 1–3 секунды. Обычная Flash на бесплатном тарифе часто
 * перегружена (503 или таймаут), поэтому она запасная: у неё свой лимит.
 */
const DEFAULT_MODELS = 'gemini-flash-lite-latest,gemini-flash-latest';

const CATEGORIES: RiskCategory[] = ['economic', 'political', 'social', 'technological', 'natural'];
const DEPARTMENT_IDS = new Set<string>(DEPARTMENTS.map((d) => d.id));

/** Список через запятую из переменной окружения */
function readList(value = '') {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function clampInt(value: unknown, min: number, max: number, fallback: number) {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.max(min, Math.min(max, n));
}

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/** Модели не доверяем на слово: приводим ответ к шкалам контракта. */
function toResult(raw: unknown, request: AssessRequest, model: string, now: number): AssessResult {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawRisks = (data.risks && typeof data.risks === 'object' ? data.risks : {}) as Record<
    string,
    unknown
  >;
  const impact = clampInt(data.impact, -5, 5, 0) as ImpactScore;
  const risks = Object.fromEntries(
    CATEGORIES.map((c) => [c, clampInt(rawRisks[c], 0, 5, 0) as RiskLevel]),
  ) as Record<RiskCategory, RiskLevel>;
  const departments = Array.isArray(data.departments)
    ? [...new Set(data.departments.filter((d): d is DepartmentId => DEPARTMENT_IDS.has(d)))]
    : [];
  const explanation =
    typeof data.explanation === 'string' && data.explanation.trim()
      ? data.explanation.trim().slice(0, 600)
      : 'Модель не объяснила оценку.';
  const confidence =
    typeof data.confidence === 'number' && Number.isFinite(data.confidence)
      ? Math.max(0, Math.min(1, data.confidence))
      : 0.7;

  return {
    id: `assess-${now}`,
    title: request.title,
    text: request.text,
    source: { name: request.source ?? 'Введено вручную' },
    publishedAt: request.publishedAt ?? new Date(now).toISOString(),
    scope: pick<EventScope>(data.scope, ['local', 'national', 'global'], 'national'),
    tone: pick<Tone>(
      data.tone,
      ['positive', 'neutral', 'negative'],
      impact > 0 ? 'positive' : impact < 0 ? 'negative' : 'neutral',
    ),
    risks,
    impact,
    explanation,
    departments,
    assessment: { methods: ['llm'], confidence, model },
  };
}

/**
 * Оценка новости: сначала наши правила, потом Gemini (бесплатный тариф) уточняет их балл.
 * Если модель недоступна, остаются правила, а причину возвращаем, чтобы интерфейс о ней сказал.
 */
export async function assessNews(request: AssessRequest, now: number): Promise<AssessResult> {
  const rules = assessByRules(request, now);
  const apiKeys = readList(process.env.GEMINI_API_KEY);
  if (!apiKeys.length) return { ...rules, fallback: 'not-configured' };

  const models = readList(process.env.GEMINI_MODEL ?? DEFAULT_MODELS);
  const userText = [
    `Заголовок: ${request.title}`,
    request.source ? `Источник: ${request.source}` : null,
    `Текст: ${request.text}`,
  ]
    .filter(Boolean)
    .join('\n');

  let quota = false;
  for (const model of models) {
    for (const [index, apiKey] of apiKeys.entries()) {
      try {
        const llm = toResult(await callGemini(model, apiKey, userText), request, model, now);
        return combine(rules, llm);
      } catch (error) {
        const kind = error instanceof GeminiError ? error.kind : 'failed';
        if (kind === 'quota') quota = true;
        // В журнал пишем номер ключа, а не сам ключ
        console.warn(
          `[assess] ${model}, ключ ${index + 1}: ${error instanceof Error ? error.message : String(error)}`,
        );
        // Другой ключ поможет, только если дело в ключе. Перегрузка и таймаут общие для всех ключей
        if (kind !== 'quota' && kind !== 'key') break;
      }
    }
  }
  return { ...rules, fallback: quota ? 'quota' : 'unavailable' };
}
