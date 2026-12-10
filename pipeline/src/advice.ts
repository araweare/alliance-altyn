// Advice by templates: topic of the event (the same rules as in the labeler) and its sign → what to do.
// No LLM here: the text of an action must be predictable, the facts come from the event explanation.
import { analyzeByRules } from '../../frontend/src/shared/api/rules/assess.ts';
import type { RecommendationKind, RecommendationUrgency } from '../../frontend/src/shared/api/contract.ts';

type Action = { title: string; kind: RecommendationKind; urgency: RecommendationUrgency };

const act = (title: string, kind: RecommendationKind = 'prepare', urgency: RecommendationUrgency = 'week'): Action => ({ title, kind, urgency });

const ROAD = act('Проверить график рейсов и вахты через перевалы, подготовить объезд', 'prepare', 'today');
const POWER = act('Проверить резервное питание фабрики и запас топлива для генераторов', 'check', 'week');
const FUEL = act('Пополнить запас дизельного топлива, пока поставки идут', 'prepare', 'week');
const MONEY = act('Пересчитать бюджет закупок с новым курсом и ставками', 'check', 'week');
const TAXES = act('Посчитать, как новые платежи изменят себестоимость, и подготовить позицию компании', 'prepare', 'week');
const LICENSE = act('Сверить условия наших лицензий с новыми требованиями', 'check', 'week');
const PAYMENTS = act('Проверить запасные каналы расчётов и банки-корреспонденты', 'check', 'week');
const IMPORT = act('Проверить запас импортных реагентов и запчастей', 'check', 'week');
const PEOPLE = act('Встретиться с жителями и ответить на вопросы до того, как они станут претензией', 'prepare', 'today');
const INSPECTION = act('Закрыть замечания по безопасности до проверки', 'prepare', 'week');
const NETWORK = act('Проверить резервный канал связи с рудником', 'check', 'week');
const STAFF = act('Проверить укомплектованность смен и условия для дефицитных специалистов', 'check', 'week');

const RISK: Record<string, Action> = {
  slide: ROAD, pass: ROAD, 'local-road': ROAD, border: IMPORT, freight: act('Заложить рост тарифов в бюджет перевозок'),
  weather: act('Проверить готовность техники и вахтового посёлка к непогоде', 'check', 'today'),
  earthquake: act('Осмотреть борта карьера и дамбу хвостохранилища', 'check', 'today'),
  water: POWER, power: POWER, 'power-supply': POWER, 'local-power': POWER, 'power-price': act('Заложить рост тарифа на электроэнергию в бюджет фабрики'),
  epidemic: act('Усилить медосмотр перед заездом на вахту', 'prepare', 'today'),
  cyber: act('Проверить защиту АСУ фабрики и резервные копии', 'check', 'today'), connection: NETWORK,
  equipment: IMPORT, reagents: IMPORT, 'import-rules': IMPORT,
  'gold-price': act('Пересмотреть план продаж золота и расходы с учётом низкой цены', 'check', 'today'), 'gold-trade': LICENSE,
  'fuel-price': FUEL, 'fuel-supply': FUEL, coal: POWER,
  rate: MONEY, credit: MONEY, currency: MONEY, tax: TAXES, 'mining-tax': TAXES, 'mining-law': LICENSE,
  'license-loss': act('Собрать юристов и GR: проверить права на месторождение и подготовить позицию', 'prepare', 'now'),
  agency: act('Представить компанию новому руководству ведомства'), sanctions: PAYMENTS,
  inspection: INSPECTION, 'business-check': INSPECTION, accident: INSPECTION,
  'personal-data': act('Проверить, как мы храним персональные данные', 'check'),
  'community-mining': PEOPLE, 'community-local': PEOPLE, 'community-request': PEOPLE, unrest: PEOPLE, 'local-social': PEOPLE,
  ecology: act('Подготовить данные нашего мониторинга воды и воздуха для ответа', 'check', 'today'),
  labour: STAFF, 'staff-shortage': STAFF, salary: STAFF, theft: act('Проверить охрану складов и пропускной режим', 'check', 'today'),
};

const CHANCE: Record<string, Action> = {
  pass: act('Отправить отложенные грузы, пока перевал открыт', 'opportunity', 'today'),
  slide: act('Вернуть рейсы на обычный график', 'opportunity', 'today'), 'local-road': act('Обновить маршруты доставки на рудник', 'opportunity'),
  'gold-price': act('Рассмотреть продажу партии золота по высокой цене', 'opportunity', 'today'), 'gold-trade': act('Проверить новые условия продажи золота', 'opportunity'),
  'fuel-price': act('Докупить дизельное топливо по низкой цене', 'opportunity'), 'fuel-supply': act('Запросить у поставщиков цены по новым условиям ввоза топлива', 'opportunity'),
  'mining-law': act('Заявить предложения компании, пока правила для отрасли меняют', 'opportunity'), 'mining-tax': act('Посчитать экономию от новых платежей', 'opportunity'),
  technology: act('Оценить технологию для рудника и фабрики', 'opportunity'), education: act('Договориться с учебными заведениями о практике на руднике', 'opportunity'),
  'business-check': act('Обновить порядок приёма проверяющих по новым правилам', 'opportunity'), equipment: act('Запросить условия поставки техники', 'opportunity'),
  credit: act('Сравнить новые условия кредитов с действующими', 'opportunity'), rate: act('Сравнить новые условия кредитов с действующими', 'opportunity'),
};

// Topics the rules do not see: advice by the type of the event the model has chosen
const RISK_BY_TYPE: Record<string, Action> = {
  market: act('Проверить, закладывает ли бюджет такой сценарий', 'check'), regulation: act('Проверить, что новые правила меняют для компании', 'check'),
  infrastructure: POWER, weather_disaster: ROAD, community: PEOPLE, incident: INSPECTION,
};

export function adviceFor(event: { title: string; text: string; impact: number; event_type: string }): Action | undefined {
  const table = event.impact < 0 ? RISK : CHANCE;
  const { findings } = analyzeByRules(event);
  const topic = findings.find(f => f.inTitle && table[f.topic.id]) ?? findings.find(f => Math.sign(f.impact) === Math.sign(event.impact) && table[f.topic.id]);
  const action = topic ? table[topic.topic.id] : event.impact < 0 ? RISK_BY_TYPE[event.event_type] : undefined;
  if (!action) return undefined;
  return Math.abs(event.impact) >= 4 ? { ...action, urgency: 'now' } : action;
}
