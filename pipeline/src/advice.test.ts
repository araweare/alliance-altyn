// Usage: npm test (in pipeline/). Advice must fit the event: the cause, the sign and the place.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALL_ACTIONS, adviceFor } from './advice.ts';

const of = (title: string, impact: number, event_type: string, locality: string) => adviceFor({ title, text: title, impact, event_type, locality });

const CASES: [title: string, impact: number, type: string, locality: string, advice: RegExp | null][] = [
  // the cause, not the consequence
  ['Жители Таласа перекрыли дорогу к руднику, требуют остановить добычу', -4, 'community', 'jerooy', /Встретиться с жителями/],
  ['Рабочие рудника Джеруй объявили забастовку', -5, 'community', 'jerooy', /переговоры с работниками/],
  ['Авария на руднике Джеруй: работа остановлена, есть пострадавшие', -5, 'incident', 'jerooy', /Вывести людей/],
  ['Прокуратура оштрафовала Альянс Алтын за нарушения на руднике', -3, 'regulation', 'jerooy', /Разобрать претензию/],
  // the same topic near the mine and far from it
  ['Авария на шахте в Нарынской области, погиб рабочий', -2, 'incident', 'kg', /такая же авария/],
  ['Землетрясение магнитудой 5,8 произошло в Таласской области', -4, 'weather_disaster', 'talas', /Осмотреть борта карьера/],
  ['Запасы воды в Токтогульском водохранилище ниже прошлогодних', -2, 'infrastructure', 'kg', /лимиты/],
  // the topic is right, the title asks for another action
  ['Жители Таласа просят проверить качество воды после паводка', -4, 'community', 'talas', /волнует жителей/],
  ['Плохо чистите дороги от снега. Глава Минтранса раскритиковал подчиненных', -1, 'infrastructure', 'talas', /запас на рудник/],
  ['Жители села обратились к компании с предложением по ремонту дороги', -1, 'community', 'kg', /обращение жителей/],
  ['Альянс Алтын построит новую школу в Таласской области', 1, 'community', 'talas', /Рассказать о результатах/],
  // the topic must not contradict the rating
  ['Бензин А-95 подорожал в Кыргызстане за месяц', 1, 'market', 'kg', null],
  ['Цена золота обновила исторический максимум', 4, 'market', 'world', /продать по высокой цене/],
  // weak news without a topic and news about others get no advice
  ['Жалобы на скорость интернета: как передается трафик', -1, 'infrastructure', 'kg', null],
  ['Сборная Кыргызстана по футболу победила Узбекистан', 0, 'other', 'kg', null],
];

for (const [title, impact, type, locality, expected] of CASES)
  test(`${title} → ${expected ?? 'нет совета'}`, () => {
    const advice = of(title, impact, type, locality);
    if (expected) assert.match(advice?.title ?? 'нет совета', expected);
    else assert.equal(advice, undefined);
  });

test('only a strong risk is urgent', () => {
  assert.equal(of('На перевале Өтмөк сошёл сель, трасса перекрыта', -4, 'weather_disaster', 'talas')?.urgency, 'now');
  assert.equal(of('Цена золота обновила исторический максимум', 4, 'market', 'world')?.urgency, 'today');
  assert.equal(of('Хакеры атаковали серверы горнодобывающей компании', -1, 'incident', 'world')?.urgency, 'week');
});

test('every action says what to do, how and who', () => {
  for (const a of ALL_ACTIONS) {
    assert.ok(a.title.length <= 75, a.title);
    assert.ok(a.how.length >= 40 && a.how.length <= 170 && a.how.endsWith('.'), a.title);
    assert.ok(a.departments.length >= 1 && a.departments.length <= 4, a.title);
  }
});
