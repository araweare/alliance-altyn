import type {
  AssessRequest,
  DepartmentId,
  ImpactScore,
  NewsEvent,
  RiskCategory,
  RiskLevel,
} from '../contract';

/**
 * Демо-оценка «новость на вход → оценка на выход» на ключевых словах.
 * Это запасной режим без LLM: так система ведёт себя, когда внешняя модель недоступна.
 */

interface Rule {
  pattern: RegExp;
  risks: Partial<Record<RiskCategory, RiskLevel>>;
  /** Знак и сила влияния */
  impact: ImpactScore;
  departments: DepartmentId[];
  reason: string;
}

const RULES: Rule[] = [
  {
    pattern: /сел[ья]|лавин|оползн|паводк|наводнен/i,
    risks: { natural: 5, technological: 3 },
    impact: -4,
    departments: ['procurement', 'camp', 'security', 'geotech'],
    reason: 'стихийное бедствие может перекрыть дорогу к руднику',
  },
  {
    pattern: /перевал|трасс|дорог[аи]|Тоо-Ашуу|Өтмөк|Отмок/i,
    risks: { technological: 3, natural: 2 },
    impact: -2,
    departments: ['procurement', 'camp'],
    reason: 'затронута дорога между Бишкеком и рудником',
  },
  {
    pattern: /снег|метел|мороз|ливень|гроз|штормов/i,
    risks: { natural: 4 },
    impact: -2,
    departments: ['mine', 'safety', 'camp'],
    reason: 'погода в высокогорье влияет на работу техники и людей',
  },
  {
    pattern: /землетряс|толчк|сейсм/i,
    risks: { natural: 4 },
    impact: -2,
    departments: ['geotech', 'mine', 'safety'],
    reason: 'сейсмика опасна для бортов карьера и дамбы хвостохранилища',
  },
  {
    pattern: /дизел|топлив|бензин|ГСМ/i,
    risks: { economic: 4 },
    impact: -3,
    departments: ['procurement', 'mine', 'energy', 'finance'],
    reason: 'топливо — основа работы техники и резервного питания',
  },
  {
    pattern: /золот.{0,30}(рост|вырос|максимум|рекорд|подорож)|(рост|рекорд).{0,30}золот/i,
    risks: { economic: 5 },
    impact: 4,
    departments: ['finance', 'management'],
    reason: 'рост цены золота увеличивает выручку',
  },
  {
    pattern: /золот.{0,30}(паден|упал|снизил|подешев)/i,
    risks: { economic: 5 },
    impact: -4,
    departments: ['finance', 'management'],
    reason: 'падение цены золота снижает выручку',
  },
  {
    pattern: /электроэнерг|отключен|энергосистем|ГЭС|Токтогул/i,
    risks: { technological: 4, economic: 2 },
    impact: -3,
    departments: ['energy', 'plant'],
    reason: 'перебои с энергией грозят остановкой фабрики',
  },
  {
    pattern: /цианид|реагент|известь|мелющ/i,
    risks: { economic: 3, technological: 2 },
    impact: -2,
    departments: ['plant', 'procurement'],
    reason: 'касается реагентов и расходников фабрики',
  },
  {
    pattern: /закон|недр|лиценз|налог|Жогорку Кенеш|правительств/i,
    risks: { political: 4, economic: 2 },
    impact: -2,
    departments: ['gr-pr', 'finance', 'management'],
    reason: 'меняются правила для недропользователей',
  },
  {
    pattern: /жител|митинг|протест|жалоб|экологи/i,
    risks: { social: 4, political: 2 },
    impact: -3,
    departments: ['gr-pr', 'ecology', 'management'],
    reason: 'недовольство местных жителей может остановить работу',
  },
  {
    pattern: /хакер|кибер|вирус|утечк/i,
    risks: { technological: 4 },
    impact: -2,
    departments: ['it', 'security'],
    reason: 'угроза информационным системам и АСУ',
  },
  {
    pattern: /курс|сом|доллар|ставк|инфляц|Нацбанк|НБКР/i,
    risks: { economic: 3 },
    impact: -1,
    departments: ['finance'],
    reason: 'меняются финансовые условия',
  },
];

const LOCAL = /Талас|Джеруй|Кара-Буур|Бакай-Ата|Манас/i;

export function assessByRules(request: AssessRequest, now: number): NewsEvent {
  const text = `${request.title}. ${request.text}`;
  const matched = RULES.filter((rule) => rule.pattern.test(text));
  const isLocal = LOCAL.test(text);

  const risks: Record<RiskCategory, RiskLevel> = {
    economic: 0,
    political: 0,
    social: 0,
    technological: 0,
    natural: 0,
  };
  for (const rule of matched) {
    for (const [category, level] of Object.entries(rule.risks) as [RiskCategory, RiskLevel][]) {
      risks[category] = Math.max(risks[category], level) as RiskLevel;
    }
  }

  const strongest = matched.reduce<Rule | undefined>(
    (best, rule) => (!best || Math.abs(rule.impact) > Math.abs(best.impact) ? rule : best),
    undefined,
  );
  const boost = isLocal && strongest && strongest.impact < 0 ? -1 : 0;
  const impact = Math.max(-5, Math.min(5, (strongest?.impact ?? 0) + boost)) as ImpactScore;
  const departments = [...new Set(matched.flatMap((rule) => rule.departments))];

  return {
    id: `assess-${now}`,
    title: request.title,
    text: request.text,
    source: { name: request.source ?? 'Введено вручную' },
    publishedAt: request.publishedAt ?? new Date(now).toISOString(),
    scope: isLocal ? 'local' : 'national',
    tone: impact > 0 ? 'positive' : impact < 0 ? 'negative' : 'neutral',
    risks,
    impact,
    explanation: matched.length
      ? `${matched.map((rule) => rule.reason).join('; ')}.`.replace(/^./, (c) => c.toUpperCase())
      : 'Не касается компании: в тексте нет признаков, связанных с её работой.',
    departments,
    assessment: { methods: ['rules'], confidence: matched.length ? 0.6 : 0.5 },
  };
}
