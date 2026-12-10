import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { assessNews } from '../src/app/api/assess/_lib/assess.ts';

const NEWS = { title: 'Цена золота обновила максимум', text: 'Цена золота обновила максимум' };
const ANSWER = {
  impact: 2,
  tone: 'positive',
  scope: 'global',
  risks: { economic: 3, political: 0, social: 0, technological: 0, natural: 0 },
  departments: ['finance'],
  explanation: 'Выручка растёт вслед за ценой золота.',
  confidence: 0.9,
};

const realFetch = globalThis.fetch;
const realWarn = console.warn;
afterEach(() => {
  globalThis.fetch = realFetch;
  console.warn = realWarn;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_MODEL;
});

/** Подменяет Gemini: statuses — что отвечает каждый ключ. Возвращает порядок запросов и журнал. */
function fakeGemini(statuses, models = 'lite') {
  const calls = [];
  const log = [];
  process.env.GEMINI_API_KEY = Object.keys(statuses).join(', ');
  process.env.GEMINI_MODEL = models;
  console.warn = (line) => log.push(line);
  globalThis.fetch = async (url, init) => {
    const key = init.headers['x-goog-api-key'];
    calls.push(`${/models\/(\w+)/.exec(url)[1]}:${key}`);
    const [status, body] = [statuses[key]].flat();
    if (status !== 200) return new Response(body ?? '', { status });
    return Response.json({
      candidates: [{ content: { parts: [{ text: JSON.stringify(ANSWER) }] } }],
    });
  };
  return { calls, log };
}

test('лимит первого ключа закончился — отвечает второй', async () => {
  const { calls, log } = fakeGemini({ first: 429, second: 200 });
  const result = await assessNews(NEWS, 0);
  assert.deepEqual(calls, ['lite:first', 'lite:second']);
  assert.equal(result.fallback, undefined);
  assert.equal(result.assessment.model, 'lite');
  assert.ok(!log.join().includes('first'), 'ключ не должен попадать в журнал');
});

test('ключ не принят — берём следующий', async () => {
  const { calls } = fakeGemini({
    wrong: [400, '{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}'],
    blocked: 403,
    good: 200,
  });
  assert.equal((await assessNews(NEWS, 0)).fallback, undefined);
  assert.deepEqual(calls, ['lite:wrong', 'lite:blocked', 'lite:good']);
});

test('модель перегружена — ключи не перебираем, сразу другая модель', async () => {
  const { calls } = fakeGemini({ first: 503, second: 200 }, 'lite,flash');
  assert.equal((await assessNews(NEWS, 0)).fallback, 'unavailable');
  assert.deepEqual(calls, ['lite:first', 'flash:first']);
});

test('лимит закончился у всех — остаётся оценка правил с причиной', async () => {
  fakeGemini({ first: 429, second: 429 });
  const result = await assessNews(NEWS, 0);
  assert.equal(result.fallback, 'quota');
  assert.deepEqual(result.assessment.methods, ['rules']);
});
