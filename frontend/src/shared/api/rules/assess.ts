import type {
  AssessRequest,
  DepartmentId,
  EventScope,
  ImpactScore,
  NewsEvent,
  RiskCategory,
  RiskLevel,
} from '../contract.ts';
import { placeOf, type Place } from './places.ts';
import { NOISE, TOPICS, type Topic } from './topics.ts';
import { normalize } from './words.ts';

/**
 * Оценка новости правилами — основа системы: работает без интернета и внешних моделей.
 *
 * 1. Спорт, шоу-бизнес и происшествия отсеиваем по заголовку.
 * 2. Ищем темы из topics.ts в заголовке, а потом в начале текста. Тема из текста слабее.
 * 3. Что с темой происходит (дорожает, закрыли, отменили), читаем в том же предложении.
 * 4. Поправка на место: у рудника сильнее, в другой области слабее, за границей не касается.
 * 5. Влияние новости — по самой сильной теме, категории и подразделения — по всем найденным.
 */

const LEAD_LENGTH = 400;

export interface Finding {
  topic: Topic;
  impact: number;
  reason: string;
  inTitle: boolean;
  tag?: string;
}

function variantIn(topic: Topic, sentence: string) {
  const [first] = topic.variants
    .flatMap((variant) => {
      const at = variant.when ? sentence.search(variant.when) : sentence.length;
      return at >= 0 ? [{ variant, at }] : [];
    })
    .sort((a, b) => a.at - b.at);
  return first?.variant;
}

function adjustToPlace(impact: number, topic: Topic, place: Place) {
  if (topic.reach !== 'place' || impact === 0) return impact;
  if (place === 'local' && impact < 0) return Math.max(-5, impact - 1);
  if (place === 'region') return Math.sign(impact) * Math.max(1, Math.floor(Math.abs(impact) / 2));
  return impact;
}

function findTopics(title: string, lead: string, place: Place): Finding[] {
  const sentences = lead.split(/(?<=[.!?])\s+/).filter(Boolean);
  return TOPICS.flatMap((topic): Finding[] => {
    if (topic.reach !== 'world' && place === 'foreign') return [];
    const matches = (s: string) => topic.all.every((re) => re.test(s)) && !topic.not?.test(s);
    const inTitle = matches(title);
    const sentence = inTitle ? title : sentences.find(matches);
    const variant = sentence && variantIn(topic, sentence);
    if (!variant) return [];
    const impact = adjustToPlace(variant.impact, topic, place);
    const { reason, tag } = variant;
    if (inTitle) return [{ topic, impact, reason, inTitle, tag }];
    // Слабую тему, мелькнувшую в тексте, не берём: новость, скорее всего, о другом
    if (Math.abs(impact) < 2) return [];
    return [{ topic, impact: impact - Math.sign(impact), reason, inTitle, tag }];
  });
}

/** Балл категории следует за силой влияния: −1 → 2, −3 → 4, ±4 и ±5 → 5. Вторая категория слабее. */
function risksOf(findings: Finding[]) {
  const risks: Record<RiskCategory, RiskLevel> = {
    economic: 0,
    political: 0,
    social: 0,
    technological: 0,
    natural: 0,
  };
  for (const { topic, impact } of findings) {
    const level = Math.min(5, Math.abs(impact) + 1);
    risks[topic.category] = Math.max(risks[topic.category], level) as RiskLevel;
    if (topic.also) {
      risks[topic.also] = Math.max(risks[topic.also], level - 1) as RiskLevel;
    }
  }
  return risks;
}

function scopeOf(place: Place, main?: Finding): EventScope {
  if (place === 'local') return 'local';
  // Золото, топливо, ставка ФРС: места в новости нет, и тема к месту не привязана
  const isWorldwide = place === 'unknown' && main?.topic.reach === 'world';
  return place === 'foreign' || isWorldwide ? 'global' : 'national';
}

function explain(findings: Finding[], place: Place) {
  // Причины другого знака не показываем: они спорили бы с итоговой оценкой
  const sign = Math.sign(findings[0]?.impact ?? 0);
  const agreeing = findings.filter((f) => Math.sign(f.impact) === sign).map((f) => f.reason);
  const reasons = [...new Set(agreeing)].slice(0, 2).join('; ');
  const text = `${reasons.charAt(0).toUpperCase()}${reasons.slice(1)}.`;
  const isElsewhere = place === 'region' && findings[0]?.topic.reach === 'place';
  return isElsewhere ? `${text} Событие не в Таласской области, поэтому влияние слабее.` : text;
}

/** Темы, место и шум: то, из чего складывается оценка. Этим же пользуется пайплайн (pipeline/src/model.ts). */
export function analyzeByRules(request: Pick<AssessRequest, 'title' | 'text'>) {
  const title = normalize(request.title);
  const lead = normalize(request.text).slice(0, LEAD_LENGTH);
  const place = placeOf(title, lead);
  const isNoise = NOISE.test(title);

  // Сильные темы вперёд, при равной силе риск важнее возможности, а заголовок важнее текста
  const findings = (isNoise ? [] : findTopics(title, lead, place)).sort(
    (a, b) =>
      Math.abs(b.impact) - Math.abs(a.impact) ||
      a.impact - b.impact ||
      Number(b.inTitle) - Number(a.inTitle),
  );
  return { place, isNoise, findings };
}

export function assessByRules(request: AssessRequest, now: number): NewsEvent {
  const { place, isNoise, findings } = analyzeByRules(request);
  const [main] = findings;
  const impact = (main?.impact ?? 0) as ImpactScore;
  const departments: DepartmentId[] = [...new Set(findings.flatMap((f) => f.topic.departments))];

  let confidence = isNoise ? 0.8 : 0.6;
  if (main) {
    confidence = main.inTitle ? 0.75 : 0.55;
    if (place === 'local') confidence += 0.1;
    if (impact === 0) confidence -= 0.2;
  }

  return {
    id: `assess-${now}`,
    title: request.title,
    text: request.text,
    source: { name: request.source ?? 'Введено вручную' },
    publishedAt: request.publishedAt ?? new Date(now).toISOString(),
    scope: scopeOf(place, main),
    tone: impact > 0 ? 'positive' : impact < 0 ? 'negative' : 'neutral',
    risks: risksOf(findings),
    impact,
    explanation: main
      ? explain(findings, place)
      : 'Не касается компании: в новости нет тем, связанных с её работой.',
    departments,
    assessment: { methods: ['rules'], confidence: Math.round(confidence * 100) / 100 },
  };
}
