import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { assessByRules } from '../src/shared/api/rules/assess.ts';
import { score } from './score.mjs';

const CASES = JSON.parse(readFileSync(new URL('./assess-cases.json', import.meta.url), 'utf8'));
const assess = (title, text = '') => assessByRules({ title, text }, 0);
const from = (name) => CASES.filter((item) => item.from === name);

test('все примеры из Приложения 2 кейса оценены верно', () => {
  assert.deepEqual(score(from('case'), assessByRules).misses, []);
});

test('ловушки: похожие слова, победы «золотом», открытая дорога, кыргызский язык', () => {
  assert.deepEqual(score(from('trap'), assessByRules).misses, []);
});

test('на настоящих заголовках не меньше 95% верных решений «касается или нет»', () => {
  const { relevance, misses } = score(from('feed'), assessByRules);
  assert.ok(relevance >= 0.95, `${relevance}\n${misses.join('\n')}`);
});

test('сель на дороге Бишкек — Талас требует реакции, сель в другой области слабее', () => {
  assert.equal(assess('Сель перекрыл трассу Бишкек — Талас').impact, -4);
  assert.ok(assess('Сель сошёл в Баткенской области').impact >= -2);
});

test('стихия за границей компании не касается', () => {
  assert.equal(assess('В Алматы сошёл сель').impact, 0);
});

test('законопроект слабее принятого закона', () => {
  const draft = assess('Депутаты предлагают поправки в закон о недрах').impact;
  const adopted = assess('Приняты поправки в закон о недрах').impact;
  assert.ok(adopted < draft && draft < 0, `${adopted} ${draft}`);
});

test('направление берётся рядом с темой, а не из другой части текста', () => {
  const event = assess(
    'Цена золота обновила исторический максимум',
    'Унция выросла на фоне ожиданий снижения ставки ФРС.',
  );
  assert.equal(event.impact, 4);
});

test('тема только в тексте даёт оценку слабее, чем тема в заголовке', () => {
  const inTitle = assess('Жители Таласа перекрыли дорогу к руднику');
  const inText = assess('Итоги недели', 'Жители Таласа перекрыли дорогу к руднику.');
  assert.ok(Math.abs(inText.impact) < Math.abs(inTitle.impact));
  assert.ok(inText.impact < 0);
  assert.ok(inText.assessment.confidence < inTitle.assessment.confidence);
});

test('масштаб: рудник, страна или мир', () => {
  assert.equal(assess('Перевал Өтмөк закрыт из-за снега').scope, 'local');
  assert.equal(assess('Приняты поправки в закон о недрах').scope, 'national');
  assert.equal(assess('Цена золота обновила максимум').scope, 'global');
});

test('объяснение не спорит с оценкой: причины другого знака в него не попадают', () => {
  const { impact, explanation } = assess('Без государственных субсидий стоимость ГСМ возрастёт');
  assert.ok(impact < 0);
  assert.match(explanation, /дорожает/);
  assert.doesNotMatch(explanation, /спокойнее/);
});

test('упоминание компании без события не получает знака, но доходит до GR и PR', () => {
  const event = assess('«Альянс Алтын» рассказала о работе на Джеруе');
  assert.equal(event.impact, 0);
  assert.ok(event.departments.includes('gr-pr'));
});

test('новость не о компании: нули везде и пустой список подразделений', () => {
  const event = assess('Результаты футбольного матча');
  assert.equal(event.impact, 0);
  assert.deepEqual(event.departments, []);
  assert.ok(Object.values(event.risks).every((level) => level === 0));
});

test('события у нашей компании оценены сильнее, чем в отрасли', () => {
  assert.equal(assess('Авария на руднике Джеруй').impact, -5);
  assert.equal(assess('Правительство отозвало лицензию на месторождение Джеруй').impact, -5);
  assert.equal(assess('Прокуратура оштрафовала Альянс Алтын за нарушения').impact, -3);
  assert.equal(assess('В реке рядом с рудником Джеруй превышение цианидов').impact, -4);
  assert.equal(assess('Проверка на Джеруе нарушений не выявила').impact, 0);
});

test('закон о налоге на добычу: знак зависит от того, вырос налог или снизился', () => {
  assert.ok(assess('Подписан закон о снижении налога для горнодобывающих компаний').impact > 0);
  assert.ok(assess('Подписан закон о повышении налога для горнодобывающих компаний').impact < 0);
});

test('забастовка: на руднике требует реакции, завершённая уже не риск, за границей не касается', () => {
  const onStrike = assess('Рабочие рудника объявили забастовку из-за задержки зарплат');
  assert.equal(onStrike.impact, -4);
  assert.ok(onStrike.departments.includes('hr'));
  assert.ok(assess('Забастовка на руднике Джеруй завершена, люди вышли на смену').impact > 0);
  assert.equal(assess('В Казахстане бастуют шахтёры').impact, 0);
});

test('авария на станции в другой области бьёт по всей энергосистеме', () => {
  assert.equal(assess('На ТЭЦ Бишкека авария, подача электроэнергии ограничена').impact, -3);
  assert.equal(assess('Авария на Токтогульской ГЭС, остановлен один агрегат').impact, -3);
});

test('электричество: внезапное отключение сильнее дефицита и статистики', () => {
  assert.equal(assess('Веерные отключения электроэнергии введены по всей стране').impact, -3);
  const review = 'В каких регионах Кыргызстана стали чаще отключать электричество: статистика';
  assert.equal(assess(review).impact, -2);
  assert.equal(assess('Дефицит электроэнергии продлится ещё два года').impact, -2);
});
