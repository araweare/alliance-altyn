import assert from 'node:assert/strict';
import { test } from 'node:test';

import { combine } from '../src/app/api/assess/_lib/combine.ts';

const NONE = { economic: 0, political: 0, social: 0, technological: 0, natural: 0 };

const event = (impact, risks = {}, rest = {}) => ({
  id: 'x',
  title: 'Заголовок',
  text: 'Текст',
  source: { name: 'Источник' },
  publishedAt: '2026-12-09T00:00:00.000Z',
  scope: 'national',
  tone: impact > 0 ? 'positive' : impact < 0 ? 'negative' : 'neutral',
  risks: { ...NONE, ...risks },
  impact,
  explanation: `оценка ${impact}`,
  departments: [],
  assessment: { methods: ['rules'], confidence: 0.75 },
  ...rest,
});

const byRules = (impact, risks, rest) => event(impact, risks, rest);
const byLlm = (impact, risks, rest) =>
  event(impact, risks, {
    explanation: `модель: ${impact}`,
    assessment: { methods: ['llm'], confidence: 0.99, model: 'gemini-test' },
    ...rest,
  });

test('модель сдвигает оценку правил не больше чем на один балл', () => {
  const rules = byRules(-3, { natural: 4 });
  assert.equal(combine(rules, byLlm(-5, { natural: 5 })).impact, -4);
  assert.equal(combine(rules, byLlm(-3, { natural: 4 })).impact, -3);
  assert.equal(combine(rules, byLlm(4, { natural: 1 })).impact, -2);
});

test('тему нашла только модель: принимаем, но не сильнее ±3 и с меньшей уверенностью', () => {
  const result = combine(byRules(0), byLlm(-5, { political: 5 }));
  assert.equal(result.impact, -3);
  assert.equal(result.risks.political, 4);
  assert.ok(result.assessment.confidence <= 0.6);
});

test('правила узнали тему, но не направление: направление подсказывает модель', () => {
  const result = combine(byRules(0, { economic: 1 }), byLlm(2, { economic: 3 }));
  assert.equal(result.impact, 2);
});

test('модель считает новость посторонней: оценка правил слабее на шаг, уверенность низкая', () => {
  const result = combine(byRules(-3, { natural: 4 }), byLlm(0));
  assert.equal(result.impact, -2);
  assert.equal(result.risks.natural, 3);
  assert.ok(result.assessment.confidence <= 0.5);
});

test('обе стороны считают новость посторонней: нули и пустой список подразделений', () => {
  const result = combine(byRules(0), byLlm(0, {}, { departments: ['it'] }));
  assert.equal(result.impact, 0);
  assert.deepEqual(result.risks, NONE);
  assert.deepEqual(result.departments, []);
});

test('уверенность зависит от согласия, а не от того, что модель говорит о себе', () => {
  const rules = byRules(-3, { natural: 4 });
  const agree = combine(rules, byLlm(-3, { natural: 4 })).assessment.confidence;
  const near = combine(rules, byLlm(-5, { natural: 5 })).assessment.confidence;
  const argue = combine(rules, byLlm(3, { natural: 2 })).assessment.confidence;
  assert.ok(agree > near && near > argue, `${agree} > ${near} > ${argue}`);
});

test('категорию, которой правила не увидели, модель добавляет не выше 2', () => {
  const result = combine(byRules(-3, { natural: 4 }), byLlm(-3, { natural: 4, social: 5 }));
  assert.equal(result.risks.social, 2);
});

test('объяснение модели берём, только если итог совпал с ней по знаку', () => {
  const rules = byRules(-3, { natural: 4 });
  assert.equal(combine(rules, byLlm(-4, { natural: 4 })).explanation, 'модель: -4');
  assert.equal(combine(rules, byLlm(4, { natural: 1 })).explanation, 'оценка -3');
});

test('подразделения складываем, тональность следует за итогом, методы названы оба', () => {
  const result = combine(
    byRules(-3, { natural: 4 }, { departments: ['camp', 'mine'], scope: 'local' }),
    byLlm(-3, { natural: 4 }, { departments: ['mine', 'it'], tone: 'positive' }),
  );
  assert.deepEqual(result.departments, ['camp', 'mine', 'it']);
  assert.equal(result.tone, 'negative');
  assert.equal(result.scope, 'local');
  assert.deepEqual(result.assessment.methods, ['rules', 'llm']);
  assert.equal(result.assessment.model, 'gemini-test');
});
