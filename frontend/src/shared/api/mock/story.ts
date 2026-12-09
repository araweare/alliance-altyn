import type { NewsEvent } from '../contract';
import { DAY } from './time';

/**
 * Об одном событии пишут сразу несколько изданий. В индексе оно должно считаться один раз,
 * иначе индекс меряет шум в прессе, а не обстановку. Сюжет — это новости с одним знаком влияния,
 * вышедшие не дальше трёх дней друг от друга, у которых совпадает большая часть слов заголовка.
 */
const STORY_WINDOW = 3 * DAY;
const MIN_COMMON_WORDS = 3;
const MIN_OVERLAP = 0.6;

/** Грубая основа слова: «селя» и «сель», «трассу» и «трасса» должны совпасть. */
function stem(word: string) {
  return word.replace(/[аеёийоуыьэюяөү]+$/, '').slice(0, 5);
}

function titleWords(title: string) {
  const words = title.toLowerCase().match(/[\p{L}\d]{3,}/gu) ?? [];
  return new Set(words.map(stem).filter((word) => word.length > 1));
}

interface Entry {
  event: NewsEvent;
  at: number;
  words: Set<string>;
}

function isSameStory(a: Entry, b: Entry) {
  if (Math.sign(a.event.impact) !== Math.sign(b.event.impact)) return false;
  if (Math.abs(a.at - b.at) > STORY_WINDOW) return false;
  // «Закрыт Өтмөк» и «закрыт Тоо-Ашуу» похожи словами, но это разные события
  if (a.event.geo && b.event.geo && a.event.geo.place !== b.event.geo.place) return false;
  const common = [...a.words].filter((word) => b.words.has(word)).length;
  return common >= MIN_COMMON_WORDS && common / Math.min(a.words.size, b.words.size) >= MIN_OVERLAP;
}

/** Делит события на сюжеты: каждое попадает ровно в один. */
export function groupStories(events: NewsEvent[]): NewsEvent[][] {
  const stories: Entry[][] = [];
  const entries = events
    .map((event) => ({
      event,
      at: Date.parse(event.publishedAt),
      words: titleWords(event.title),
    }))
    .sort((a, b) => a.at - b.at);
  for (const entry of entries) {
    const story = stories.find((members) => members.some((other) => isSameStory(entry, other)));
    if (story) story.push(entry);
    else stories.push([entry]);
  }
  return stories.map((members) => members.map((entry) => entry.event));
}
