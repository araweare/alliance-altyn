// Advice by templates: topic of the event (the same rules as in the labeler) and its sign → what to do at Jerooy, how and who does it.
// No LLM here: the text of an action must be predictable, the facts come from the event explanation.
// Company facts are from the case: open pit and underground mine, gold plant, own small HPP, tailings dam, rotational camp, road over the passes.
import { analyzeByRules, type Finding } from '../../frontend/src/shared/api/rules/assess.ts';
import type { DepartmentId, RecommendationKind, RecommendationUrgency } from '../../frontend/src/shared/api/contract.ts';

export type Action = { title: string; how: string; departments: DepartmentId[]; kind: RecommendationKind; urgency: RecommendationUrgency };
type Rule = Action | { near: Action; far: Action }; // near: in Talas region or strong enough to be felt there

const act = (kind: RecommendationKind, urgency: RecommendationUrgency, departments: DepartmentId[], title: string, how: string): Action =>
  ({ title, how, departments, kind, urgency });

// --- risks -----------------------------------------------------------------------

const ROAD_CLOSED = act('prepare', 'today', ['procurement', 'camp'], 'Перенести рейсы и смену вахты, пока дорога закрыта',
  'Уточнить в МЧС срок открытия, предупредить вахту и посчитать, на сколько дней на руднике хватит топлива, реагентов и продуктов.');
const ROAD_THREAT = act('prepare', 'today', ['procurement', 'camp'], 'Завезти запас на рудник до ухудшения дороги',
  'Отправить топливо, реагенты и продукты заранее, рейсы вахты планировать на светлое время и сверять с прогнозом МЧС.');
const WEATHER = act('prepare', 'today', ['mine', 'safety', 'camp'], 'Подготовить карьер, технику и посёлок к непогоде',
  'Сверить взрывные работы и рейсы с прогнозом, проверить отопление посёлка, технику для расчистки снега и связь.');
const QUAKE = act('check', 'today', ['geotech', 'mine', 'safety'], 'Осмотреть борта карьера и дамбу хвостохранилища',
  'До конца осмотра не вести взрывные работы и не спускать людей в подземные выработки.');
const QUAKE_FAR = act('check', 'week', ['geotech'], 'Сверить наблюдения за бортами карьера и дамбой хвостохранилища',
  'Сравнить замеры до и после толчков. Если есть отклонения, провести осмотр на месте.');
const POWER_LIMITS = act('prepare', 'week', ['energy', 'plant'], 'Согласовать с энергосистемой лимиты для рудника и фабрики',
  'Закрепить письменно объём и график ограничений, определить, какие участки фабрики можно остановить первыми.');
const POWER_OUTAGE = act('check', 'today', ['energy', 'plant', 'assets'], 'Проверить резервное питание фабрики, рудника и посёлка',
  'Запустить генераторы под нагрузкой, замерить запас топлива и повторить порядок плавной остановки фабрики.');
const POWER_PLANNED = act('prepare', 'week', ['energy', 'assets', 'camp'], 'Сверить график отключений с планом работ',
  'Перенести ремонт оборудования на часы отключений и предупредить вахтовый посёлок.');
const WATER = act('check', 'week', ['energy', 'finance'], 'Пересчитать выработку нашей малой ГЭС при низкой воде',
  'Сравнить приток с прошлым годом и оценить, сколько электроэнергии придётся добрать из сети и по какой цене.');
const FUEL_STOCK = act('prepare', 'week', ['procurement', 'mine', 'energy'], 'Пополнить запас дизельного топлива на руднике',
  'Посчитать, на сколько дней хватит запаса технике и генераторам, и договориться с запасным поставщиком.');
const FUEL_PRICE = act('prepare', 'week', ['procurement', 'finance'], 'Зафиксировать цену дизельного топлива в договорах',
  'Запросить цены у нескольких поставщиков, закупить запас до следующего повышения и обновить затраты рудника.');
const GOLD_DOWN = act('check', 'today', ['finance', 'management'], 'Пересчитать выручку и план продаж по новой цене золота',
  'Показать руководству, при какой цене добыча остаётся прибыльной, и решить, какие расходы можно отложить.');
const CURRENCY = act('check', 'week', ['finance', 'procurement'], 'Обновить бюджет по новому курсу доллара',
  'Цена золота считается в долларах: пересчитать выручку в сомах и расходы на импорт, выбрать даты крупных закупок.');
const CREDIT_UP = act('check', 'week', ['finance'], 'Пересчитать стоимость действующих и новых кредитов',
  'Проверить, какие ставки могут вырасти по договорам, и решить, стоит ли переносить новые займы.');
const LICENSE = act('check', 'week', ['gr-pr', 'ecology', 'management'], 'Сверить лицензию на Джеруй с требованиями государства',
  'Пройти с юристами по условиям, срокам и отчётам. Расхождения закрыть до того, как их найдёт проверка.');
const LICENSE_OWN = act('prepare', 'now', ['management', 'gr-pr', 'finance'], 'Собрать юристов и защитить право на добычу на Джеруе',
  'Проверить основания решения и сроки обжалования, подготовить обращение к правительству и план для работников и поставщиков.');
const LAW_DRAFT = act('prepare', 'week', ['gr-pr', 'management'], 'Направить предложения компании к поправкам о недрах',
  'Выписать пункты, которые касаются Джеруя, и обсудить их с профильным ведомством до голосования.');
const INSPECTION = act('prepare', 'week', ['safety', 'mine', 'geotech'], 'Закрыть замечания по безопасности до проверки',
  'Пройти рудник, фабрику и хвостохранилище по списку прошлых замечаний и собрать документы.');
const ACCIDENT_OWN = act('prepare', 'now', ['safety', 'medical', 'mine', 'management'], 'Вывести людей и остановить опасный участок',
  'Оказать помощь пострадавшим, вызвать спасателей, сохранить место для расследования, сообщить семьям и надзору.');
const ACCIDENT_OTHER = act('check', 'week', ['safety', 'mine', 'geotech'], 'Проверить, возможна ли такая же авария на нашем руднике',
  'Разобрать причины с начальниками участков, осмотреть опасные места и провести внеплановый инструктаж.');
const PEOPLE = act('prepare', 'today', ['gr-pr', 'ecology', 'management'], 'Встретиться с жителями и выслушать их требования',
  'Отправить на встречу руководителя и эколога, показать данные о воде и воздухе, назвать срок ответа.');
const PEOPLE_LOCAL = act('check', 'week', ['gr-pr'], 'Выяснить, что волнует жителей Таласской области',
  'Связаться с айыл окмоту, понять, связан ли вопрос с рудником, и подготовить ответ.');
const STRIKE_OWN = act('prepare', 'today', ['hr', 'management', 'mine'], 'Начать переговоры с работниками рудника',
  'Встретиться с представителями смен и профсоюзом, разобрать требования. Если смен не хватает, безопасно остановить фабрику.');
const STRIKE_OTHER = act('check', 'week', ['procurement', 'hr'], 'Проверить, затронет ли забастовка наших подрядчиков',
  'Уточнить сроки у перевозчиков и поставщиков, подготовить замену.');
const CLAIMS = act('prepare', 'today', ['management', 'safety', 'gr-pr', 'finance'], 'Разобрать претензию с юристами и устранить нарушение',
  'Проверить факты, назначить ответственного и срок, подготовить ответ ведомству и заявление для СМИ.');

const RISK: Record<string, Rule> = {
  slide: ROAD_THREAT, 'slide:closed': ROAD_CLOSED, pass: ROAD_THREAT, 'pass:closed': ROAD_CLOSED, 'local-road': ROAD_CLOSED,
  weather: WEATHER, earthquake: { near: QUAKE, far: QUAKE_FAR },
  epidemic: act('prepare', 'today', ['medical', 'camp', 'hr'], 'Усилить медосмотр перед заездом на вахту',
    'Проверять температуру и симптомы при посадке в Бишкеке и Таласе, подготовить в посёлке место для изоляции.'),

  // low water at Toktogul means limits in the national grid, low water in Talas means less power from our own HPP
  water: { near: WATER, far: POWER_LIMITS }, power: POWER_LIMITS, 'power:outage': POWER_OUTAGE, 'power:planned': POWER_PLANNED, 'power-plant': POWER_OUTAGE, 'power-supply': POWER_LIMITS,
  'power-price': act('prepare', 'week', ['energy', 'finance'], 'Заложить новый тариф на электроэнергию в себестоимость',
    'Пересчитать затраты фабрики и рудника, оценить, какую часть закроет собственная малая ГЭС.'),
  coal: act('check', 'week', ['camp', 'procurement'], 'Проверить запас топлива для отопления вахтового посёлка',
    'Посчитать остаток до конца отопительного сезона и заказать недостающее до роста цен.'),

  cyber: act('check', 'today', ['it', 'security'], 'Проверить защиту АСУ фабрики и резервные копии',
    'Убедиться, что сеть управления фабрикой отделена от офисной, сменить пароли подрядчиков, восстановить одну копию на пробу.'),
  connection: act('check', 'week', ['it', 'safety'], 'Проверить резервный канал связи с рудником',
    'Сделать пробный вызов по резервному каналу и рациям, убедиться, что диспетчер слышит все участки.'),
  equipment: act('check', 'week', ['assets', 'procurement'], 'Проверить запас запчастей для горной техники и мельниц',
    'Составить список деталей, без которых встанет добыча или фабрика, и найти для них второго поставщика.'),
  reagents: act('check', 'week', ['plant', 'procurement'], 'Проверить запас реагентов и мелющих шаров для фабрики',
    'Посчитать, на сколько недель работы хватит склада, и запросить цены у второго поставщика.'),

  'gold-price': GOLD_DOWN, 'gold-demand': GOLD_DOWN, currency: CURRENCY, rate: CREDIT_UP, credit: CREDIT_UP,
  'gold-trade': act('check', 'week', ['finance', 'gr-pr', 'management'], 'Проверить договоры на продажу и вывоз золота',
    'Сверить с новыми условиями покупателя, документы о происхождении золота и сроки оплаты.'),
  'fuel-price': FUEL_PRICE, 'fuel-supply': FUEL_STOCK,
  freight: act('prepare', 'week', ['procurement', 'finance'], 'Заложить рост тарифов в бюджет перевозок',
    'Сравнить железную дорогу и автотранспорт по крупным грузам, часть поставок провести до повышения.'),
  invoice: act('check', 'week', ['finance', 'it'], 'Подготовить учёт к новым требованиям отчётности',
    'Сверить формы и сроки, обновить настройки учётной системы и предупредить поставщиков.'),

  tax: act('check', 'week', ['finance', 'procurement'], 'Заложить новые налоги и пошлины в бюджет закупок',
    'Посчитать прибавку к цене оборудования, материалов и топлива, пересмотреть сроки ввоза.'),
  'tax:draft': act('prepare', 'week', ['finance', 'gr-pr'], 'Посчитать, во что обойдутся предложенные налоги',
    'Передать расчёт в GR, чтобы направить предложения компании до принятия решения.'),
  'mining-tax': act('check', 'week', ['finance', 'management', 'gr-pr'], 'Пересчитать себестоимость золота с новыми платежами',
    'Уточнить, с какой даты платить, и показать руководству, как изменятся прибыль и план добычи.'),
  'mining-tax:draft': act('prepare', 'week', ['finance', 'gr-pr'], 'Подготовить расчёт к обсуждению новых платежей за недра',
    'Показать, как изменятся налоги, рабочие места и добыча на Джеруе, и передать предложения в Жогорку Кенеш.'),
  'mining-law': LICENSE, 'mining-law:draft': LAW_DRAFT, 'license-loss': LICENSE, 'license-loss:own': LICENSE_OWN,
  agency: act('prepare', 'week', ['gr-pr', 'management'], 'Познакомить новое руководство ведомства с работой рудника',
    'Назначить встречу, передать справку о добыче, налогах и согласованиях, которые сейчас в работе.'),
  'local-power': act('prepare', 'week', ['gr-pr', 'management'], 'Встретиться с новым руководством области',
    'Рассказать о планах рудника, налогах и рабочих местах, подтвердить действующие договорённости.'),
  'import-rules': act('check', 'week', ['procurement', 'assets'], 'Проверить документы на грузы, которые уже в пути',
    'Уточнить у таможенного брокера, какие поставки оборудования и реагентов попадают под новые правила.'),
  border: act('prepare', 'week', ['procurement', 'plant', 'assets'], 'Найти запасной маршрут для импортных грузов',
    'Проверить, какие запчасти и реагенты стоят на границе и на сколько недель хватит склада.'),
  sanctions: act('check', 'week', ['finance', 'procurement'], 'Проверить запасные каналы расчётов',
    'Уточнить у банков, пройдут ли платежи поставщикам и выручка за золото, и подготовить второй банк.'),

  inspection: INSPECTION, accident: ACCIDENT_OTHER, 'accident:own': ACCIDENT_OWN, 'company-claims': CLAIMS,
  'business-check': act('prepare', 'week', ['safety', 'finance'], 'Назначить ответственных за приём проверяющих',
    'Собрать в одном месте разрешения, журналы и отчёты, проверить сроки их действия.'),
  'company-output': act('prepare', 'today', ['management', 'mine', 'plant', 'finance'], 'Собрать штаб по запуску остановленных работ',
    'Назвать причину и срок запуска, пересчитать план добычи и выручку, предупредить покупателей и поставщиков.'),
  'personal-data': act('check', 'week', ['it', 'hr'], 'Проверить, как хранятся данные работников',
    'Составить список систем с личными данными, закрыть лишние доступы и обновить согласия.'),

  'community-mining': PEOPLE, 'community-local': PEOPLE_LOCAL,
  'community-request': act('prepare', 'week', ['gr-pr'], 'Ответить на обращение жителей',
    'Назначить ответственного, назвать срок и сообщить решение на встрече в селе.'),
  unrest: act('prepare', 'today', ['security', 'camp', 'gr-pr', 'management'], 'Усилить охрану рудника и перенести рейсы',
    'Ограничить въезд, согласовать действия с милицией и акимиатом, отложить перевозку золота и смену вахты.'),
  strike: STRIKE_OTHER, 'strike:own': STRIKE_OWN,
  labour: act('prepare', 'week', ['hr', 'camp'], 'Обсудить условия труда с представителями смен',
    'Собрать вопросы о зарплате, графике и быте до того, как они станут требованиями.'),
  'staff-shortage': act('check', 'week', ['hr'], 'Проверить, каких специалистов не хватает на вахте',
    'Составить резерв по ключевым профессиям и договориться о подготовке с учебными заведениями области.'),
  salary: act('check', 'week', ['hr', 'finance'], 'Сравнить зарплаты на руднике с рынком',
    'Начать с редких профессий: машинистов, взрывников, металлургов. Предложения передать в бюджет.'),
  ecology: act('check', 'week', ['ecology', 'plant'], 'Сверить наши пробы воды и воздуха с нормами',
    'Проверить результаты у реки и хвостохранилища и держать данные готовыми для ведомства и жителей.'),
  'ecology:own': act('check', 'today', ['ecology', 'plant', 'gr-pr'], 'Взять контрольные пробы воды и открыто сообщить результат',
    'Проверить реку, фабрику и хвостохранилище, найти источник и подготовить ответ ведомству и жителям.'),
  theft: act('check', 'today', ['security'], 'Усилить охрану складов и перевозки золота',
    'Сменить время и маршрут перевозки, проверить пропускной режим и камеры.'),
};

// --- opportunities -----------------------------------------------------------------

const chance = (departments: DepartmentId[], title: string, how: string, urgency: RecommendationUrgency = 'week') => act('opportunity', urgency, departments, title, how);
const ROAD_OPEN = chance(['procurement', 'camp'], 'Отправить отложенные грузы и вахту, пока дорога открыта',
  'Первыми везти топливо, реагенты и запчасти, пополнить запас на руднике до следующего закрытия.', 'today');
const CREDIT_DOWN = chance(['finance'], 'Сравнить новые условия кредитов с действующими',
  'Проверить, выгодно ли заменить старый кредит новым с учётом комиссий.');

const CHANCE: Record<string, Action> = {
  pass: ROAD_OPEN, slide: ROAD_OPEN,
  'local-road': chance(['procurement', 'construction', 'camp'], 'Обновить маршруты доставки на рудник',
    'Сверить с дорожниками сроки работ, пересчитать время рейсов для грузов и вахты.'),
  water: chance(['energy'], 'Загрузить нашу малую ГЭС по максимуму',
    'Проверить оборудование станции и заменить часть электроэнергии из сети своей.'),
  'power:relief': chance(['energy', 'plant'], 'Вернуть фабрику на полную загрузку',
    'Согласовать объём с энергосистемой и выполнить работы, которые откладывали из-за ограничений.', 'today'),
  'power-price': chance(['energy', 'finance'], 'Пересчитать затраты на электроэнергию по новому тарифу',
    'Обновить себестоимость и решить, куда направить экономию.'),
  'gold-price': chance(['finance', 'management'], 'Решить, какую часть золота продать по высокой цене',
    'Подготовить варианты объёма и сроков продажи, предложить, куда направить дополнительную выручку.', 'today'),
  'gold-trade': chance(['finance', 'management'], 'Сравнить новые условия продажи золота с действующими',
    'Сопоставить цену, комиссии и сроки оплаты у возможных покупателей.'),
  'fuel-price': chance(['procurement', 'mine'], 'Закупить дизельное топливо по низкой цене',
    'Сравнить предложения поставщиков и заполнить склад на руднике до закрытия перевалов.'),
  'fuel-supply': chance(['procurement', 'finance'], 'Договориться о поставках топлива на новых условиях',
    'Запросить цены, закрепить объём на год и сохранить запасного поставщика.'),
  currency: { ...CURRENCY, kind: 'opportunity' },
  rate: CREDIT_DOWN, credit: CREDIT_DOWN,
  freight: chance(['procurement'], 'Перевезти крупные грузы по сниженному тарифу',
    'Собрать заявки рудника и фабрики на квартал и согласовать график с перевозчиком.'),
  reagents: chance(['procurement', 'plant'], 'Закупить реагенты по сниженной цене',
    'Брать объём, который фабрика израсходует за срок хранения и который поместится на складе.'),
  equipment: chance(['assets', 'procurement'], 'Заказать запчасти, пока поставки налажены',
    'Начать с деталей, без которых встанет горная техника или фабрика.'),
  invoice: chance(['finance', 'it'], 'Перейти на упрощённый порядок отчётности',
    'Обновить учётную систему, предупредить поставщиков и убрать отчёты, которые больше не нужны.'),
  tax: chance(['finance', 'procurement'], 'Пересчитать закупки по новым налогам и пошлинам',
    'Проверить, какие поставки выгоднее перенести на дату снижения.'),
  'mining-tax': chance(['finance', 'management'], 'Посчитать экономию от снижения платежей за недра',
    'Предложить руководству, куда направить средства: в оборудование, геологоразведку или резерв.'),
  'mining-law': chance(['gr-pr', 'ecology', 'finance'], 'Передать ведомству предложения компании по новым правилам',
    'Собрать у экологов, геотехников и финансистов требования, которые стоит упростить, и направить одним письмом.'),
  'import-rules': chance(['procurement', 'assets'], 'Оформить ввоз оборудования по упрощённым правилам',
    'Уточнить у таможенного брокера дату и документы, перенести на неё ближайшие поставки.'),
  border: chance(['procurement'], 'Отправить грузы, которые ждали на границе',
    'Согласовать очередь с перевозчиком, первыми везти реагенты и запчасти.', 'today'),
  sanctions: chance(['finance', 'procurement'], 'Вернуться к прямым расчётам с поставщиками',
    'Уточнить у банков, какие платежи снова проходят, и сравнить комиссии.'),
  'business-check': chance(['safety', 'gr-pr'], 'Обновить порядок приёма проверяющих',
    'Уточнить, кто теперь согласует проверки, и разослать порядок начальникам участков.'),
  technology: chance(['analytics', 'plant', 'mine'], 'Оценить, подойдёт ли технология руднику и фабрике',
    'Запросить данные и цену у разработчика, посчитать выгоду и выбрать участок для пробы.'),
  education: chance(['hr', 'gr-pr'], 'Договориться о практике и наборе выпускников',
    'Предложить учебному заведению места на руднике и фабрике, назначить наставников.'),
  'strike-end': chance(['hr', 'management'], 'Закрепить договорённости с работниками',
    'Подписать согласованные условия, назвать сроки и проверить выполнение через месяц.'),
  'local-social': chance(['gr-pr'], 'Предложить участие компании в жизни Таласской области',
    'Обсудить с акимиатом, чем помочь: рабочими местами, подрядами или помощью сёлам рядом с рудником.'),
  'company-output': chance(['gr-pr', 'management'], 'Рассказать о результатах жителям и акционерам',
    'Подготовить короткое сообщение: добыча, налоги, рабочие места в Таласской области.'),
};

// --- no known topic --------------------------------------------------------------

// The model sees a serious risk, the rules see no topic: advice by the type of the event. Weak events of this kind get none.
const RISK_BY_TYPE: Record<string, Action> = {
  market: act('check', 'week', ['finance', 'procurement'], 'Пересчитать бюджет с учётом новых цен',
    'Оценить, как событие меняет выручку от золота и стоимость закупок, и показать расчёт руководству.'),
  regulation: act('check', 'week', ['gr-pr', 'management'], 'Разобрать, что новое решение меняет для компании',
    'Выписать требования, которые касаются рудника и фабрики, назначить ответственных и сроки.'),
  infrastructure: act('check', 'today', ['energy', 'it', 'procurement'], 'Проверить, коснётся ли сбой рудника и фабрики',
    'Уточнить состояние дороги, связи и электричества. При угрозе перейти на резерв.'),
  weather_disaster: act('check', 'today', ['safety', 'camp', 'mine'], 'Уточнить обстановку у рудника и на дороге',
    'Связаться с МЧС, предупредить смену и водителей. При угрозе остановить работы.'),
  community: PEOPLE_LOCAL,
  incident: act('check', 'week', ['safety', 'security'], 'Проверить, возможно ли такое происшествие у нас',
    'Разобрать причины, осмотреть похожие места на руднике и фабрике, повторить инструктаж.'),
};

// At equal impact the cause beats the consequence: residents who blocked the road need a talk, not a detour
const CAUSES = ['accident', 'strike', 'community-mining', 'unrest', 'company-claims', 'license-loss'];
const isCause = (f: Finding) => Number(CAUSES.includes(f.topic.id));

// The place does not matter: a shortage in the national grid reaches the mine from any region, a request to the company is about us
const ANYWHERE = new Set(['power', 'community-request']);

const ROAD = /дорог|трасс|перевал|проезд/i;
const REQUEST = /(жител|сельчан).*(прос[яи]|требу|жалу|жалоб|недовольн|обратил)/i;

/** The topic is right, but the title asks for another action. */
function special(topic: string, title: string, risk: boolean): Action | undefined {
  // snow on the road is about trips and the shift change, not about the pit
  if (risk && topic === 'weather' && ROAD.test(title)) return ROAD_THREAT;
  // people ask for help after a flood: the answer is a talk with them, not a stock of diesel
  if (risk && (topic === 'slide' || topic === 'weather' || topic === 'water') && REQUEST.test(title)) return PEOPLE_LOCAL;
  // the company already does it, it is time to tell about it
  if (!risk && topic === 'local-social' && /альянс алтын/i.test(title)) return CHANCE['company-output'];
  return undefined;
}

export type AdviceEvent = { title: string; text: string; impact: number; event_type: string; locality: string };

export function adviceFor(event: AdviceEvent): Action | undefined {
  const { impact } = event;
  const risk = impact < 0;
  const isLocal = event.locality === 'jerooy' || event.locality === 'talas';
  const table: Record<string, Rule> = risk ? RISK : CHANCE;
  const ruleOf = (f: Finding) => special(f.topic.id, event.title, risk) ?? table[`${f.topic.id}:${f.tag}`] ?? table[f.topic.id];

  const [main] = analyzeByRules(event).findings
    // the topic must explain the rating of the event, not contradict it. 0: the topic is clear, its direction is not
    .filter(f => ruleOf(f) && (Math.sign(f.impact) === Math.sign(impact) || (f.impact === 0 && f.inTitle)))
    // a weak event is worth an action only if the title says so and it happens near the mine or across the country
    .filter(f => Math.abs(impact) >= 2 || (f.inTitle && (isLocal || f.topic.reach !== 'place' || ANYWHERE.has(f.topic.id))))
    .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact) || isCause(b) - isCause(a) || Number(b.inTitle) - Number(a.inTitle));

  const rule = main ? ruleOf(main) : risk && impact <= -2 ? (event.locality === 'jerooy' && impact <= -4 ? OWN_BY_TYPE : RISK_BY_TYPE)[event.event_type] : undefined;
  if (!rule) return undefined;
  const action = !('near' in rule) ? rule : isLocal || impact <= -3 ? rule.near : rule.far;
  return { ...action, urgency: urgencyOf(action, impact) };
}

/** A strong risk cannot wait, a weak event is never urgent. Opportunities are at most for today. */
function urgencyOf(action: Action, impact: number): RecommendationUrgency {
  if (impact <= -4) return 'now';
  if (Math.abs(impact) < 2) return 'week';
  return action.urgency === 'now' ? 'today' : action.urgency;
}

// The same, but at our own mine
const OWN_BY_TYPE: Record<string, Action> = { ...RISK_BY_TYPE, incident: ACCIDENT_OWN, community: PEOPLE, regulation: CLAIMS };

export const ALL_ACTIONS: Action[] = [...Object.values(RISK), ...Object.values(CHANCE), ...Object.values(RISK_BY_TYPE), ...Object.values(OWN_BY_TYPE)]
  .flatMap(rule => 'near' in rule ? [rule.near, rule.far] : [rule]);
