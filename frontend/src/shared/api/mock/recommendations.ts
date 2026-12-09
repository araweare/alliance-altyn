import type { Recommendation } from '../contract';
import { DB_EVENTS } from './db-events';
import { resolveMoment, type Moment } from './time';

type Seed = Omit<Recommendation, 'createdAt' | 'validUntil'> & {
  createdAt: Moment;
  validUntil?: Moment;
};

/** Советы модели по демо-событиям из events.ts (поле eventIds). */
const SEEDS: Seed[] = [
  {
    id: 'r01',
    title: 'Не отправлять грузы и колонны в Бишкек до открытия трассы',
    rationale:
      'Сель перекрыл трассу Бишкек — Талас у перевала Өтмөк, расчистка займёт не меньше суток. На двое суток объявлена метель, на Тоо-Ашуу грузовики пускают колоннами.',
    kind: 'avoid',
    urgency: 'now',
    departments: ['procurement', 'security', 'camp'],
    eventIds: ['e01', 'e02', 'e03'],
    createdAt: { hoursAgo: 2 },
    validUntil: { hoursAhead: 24 },
    generatedBy: 'llm',
    confidence: 0.87,
  },
  {
    id: 'r02',
    title: 'Перенести пересменку вахты или организовать объезд',
    rationale:
      'Трасса к руднику закрыта, а прогноз на ближайшие двое суток плохой. Смена, которая должна выехать из Бишкека, рискует застрять на перевале.',
    kind: 'prepare',
    urgency: 'today',
    departments: ['camp', 'hr', 'safety'],
    eventIds: ['e01', 'e02'],
    createdAt: { hoursAgo: 2 },
    validUntil: { hoursAhead: 36 },
    generatedBy: 'llm',
    confidence: 0.79,
  },
  {
    id: 'r03',
    title: 'Подготовить резервное питание ЗИФ на время отключений',
    rationale:
      'В области веерные отключения, а Токтогульское водохранилище на 12% ниже прошлогоднего. Проверьте генераторы, запас топлива для них и график работы малой ГЭС.',
    kind: 'prepare',
    urgency: 'today',
    departments: ['energy', 'plant'],
    eventIds: ['e05', 'e06'],
    createdAt: { daysAgo: 1, hour: 9 },
    validUntil: { hoursAhead: 72 },
    generatedBy: 'llm',
    confidence: 0.83,
  },
  {
    id: 'r04',
    title: 'Создать запас дизельного топлива на 30 дней',
    rationale:
      'Россия продлила запрет на экспорт дизеля до конца февраля. Цена у нас уже выросла на 4% за неделю.',
    kind: 'prepare',
    urgency: 'week',
    departments: ['procurement', 'finance'],
    eventIds: ['e12'],
    createdAt: { daysAgo: 3, hour: 14 },
    generatedBy: 'rules',
    confidence: 0.74,
  },
  {
    id: 'r05',
    title: 'Рассмотреть ускоренную продажу партии золота по рекордной цене',
    rationale:
      'Золото на историческом максимуме, Нацбанк недавно повысил цену покупки. Окно может закрыться, если цена откатится.',
    kind: 'opportunity',
    urgency: 'today',
    departments: ['finance', 'management'],
    eventIds: ['e10', 'e15'],
    createdAt: { hoursAgo: 5 },
    validUntil: { hoursAhead: 48 },
    generatedBy: 'llm',
    confidence: 0.71,
  },
  {
    id: 'r06',
    title: 'Осмотреть борта карьера и дамбу хвостохранилища после толчков',
    rationale: 'Землетрясение магнитудой 4,1 произошло в 60 км от Таласа.',
    kind: 'check',
    urgency: 'today',
    departments: ['geotech', 'mine', 'safety'],
    eventIds: ['e04'],
    createdAt: { daysAgo: 2, hour: 6 },
    generatedBy: 'rules',
    confidence: 0.9,
  },
  {
    id: 'r07',
    title: 'Подготовить открытый ответ жителям о качестве воды в реке',
    rationale:
      'Жители связывают мутную воду с горными предприятиями. Данные нашего мониторинга воды помогут снять вопрос до того, как он станет претензией.',
    kind: 'check',
    urgency: 'today',
    departments: ['gr-pr', 'ecology'],
    eventIds: ['e23'],
    createdAt: { daysAgo: 1, hour: 18 },
    generatedBy: 'llm',
    confidence: 0.78,
  },
  {
    id: 'r08',
    title: 'Закрыть замечания по охране труда до визита надзора',
    rationale:
      'После несчастного случая на другом руднике надзор проверит все предприятия отрасли.',
    kind: 'prepare',
    urgency: 'week',
    departments: ['safety', 'mine'],
    eventIds: ['e33'],
    createdAt: { daysAgo: 5, hour: 11 },
    generatedBy: 'llm',
    confidence: 0.82,
  },
];

/** Сколько действует совет модели с момента публикации новости; так же считает бэкенд. */
const ADVICE_HOURS: Record<Recommendation['urgency'], number> = { now: 24, today: 48, week: 192 };

export function buildMockRecommendations(now: number): Recommendation[] {
  const demo = SEEDS.map((seed) => ({
    ...seed,
    createdAt: resolveMoment(seed.createdAt, now),
    validUntil: seed.validUntil ? resolveMoment(seed.validUntil, now) : undefined,
  }));
  const fromDb = DB_EVENTS.flatMap(
    ({ id, hoursAgo, advice, explanation, departments, confidence }) =>
      advice
        ? [
            {
              id: `rec-${id}`,
              ...advice,
              rationale: explanation,
              departments,
              eventIds: [id],
              createdAt: resolveMoment({ hoursAgo }, now),
              validUntil: resolveMoment(
                { hoursAhead: ADVICE_HOURS[advice.urgency] - hoursAgo },
                now,
              ),
              generatedBy: 'llm' as const,
              confidence,
            },
          ]
        : [],
  );
  return [...demo, ...fromDb];
}
