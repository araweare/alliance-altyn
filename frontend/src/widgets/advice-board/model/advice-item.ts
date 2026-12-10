import { DEPARTMENTS_BY_ID } from '@/entities/department';
import type { NewsEvent } from '@/entities/event';
import type { IndexContribution } from '@/entities/impact-index';
import {
  RECOMMENDATION_URGENCY,
  type Recommendation,
  type RecommendationUrgency,
} from '@/entities/recommendation';

/** Событие, на котором основан совет */
export interface AdviceBasis {
  id: string;
  title: string;
  source: NewsEvent['source'];
  /** Вклад в индекс сейчас; нет, если событие уже не в индексе */
  delta: number | undefined;
}

/** Совет со всем, что нужно показать: сила влияния, отметка, события-основания */
export interface AdviceItem {
  advice: Recommendation;
  influence: number;
  /** Каким по счёту сделан, с нуля. null — ещё в работе */
  doneOrder: number | null;
  basis: AdviceBasis[];
}

export const DEADLINE: Record<RecommendationUrgency, string> = {
  now: 'в ближайшие часы',
  today: 'сегодня',
  week: 'на этой неделе',
};

/** Советы по срочности, внутри неё — сначала те, чьи события сильнее двигают индекс. */
export function buildAdviceItems(
  advice: Recommendation[],
  events: NewsEvent[] | undefined,
  contributions: IndexContribution[] | undefined,
  completed: string[],
): AdviceItem[] {
  const eventsById = new Map(events?.map((e) => [e.id, e]));
  const deltas = new Map(
    contributions?.filter((c) => c.kind === 'event').map((c) => [c.refId, c.delta]),
  );
  const order = (i: AdviceItem) => RECOMMENDATION_URGENCY[i.advice.urgency].order;
  const items = advice.map((r): AdviceItem => {
    const doneOrder = completed.indexOf(r.id);
    return {
      advice: r,
      influence: r.eventIds.reduce((sum, id) => sum + (deltas.get(id) ?? 0), 0),
      doneOrder: doneOrder < 0 ? null : doneOrder,
      basis: r.eventIds.flatMap((id) => {
        const event = eventsById.get(id);
        return event
          ? [{ id, title: event.title, source: event.source, delta: deltas.get(id) }]
          : [];
      }),
    };
  });
  return items.sort((a, b) => order(a) - order(b) || Math.abs(b.influence) - Math.abs(a.influence));
}

/** Текст, который руководитель отправит исполнителю в мессенджер или письмом. */
export function taskText({ advice: r, basis }: AdviceItem) {
  const [owner, ...helpers] = r.departments.map((id) => DEPARTMENTS_BY_ID[id].name);
  return [
    r.title,
    r.how,
    '',
    `Отвечает: ${owner}`,
    ...(helpers.length ? [`Участвуют: ${helpers.join(', ')}`] : []),
    `Срок: ${DEADLINE[r.urgency]}`,
    `Почему: ${r.rationale}`,
    ...(basis.length ? ['', 'Новости:'] : []),
    ...basis.map((e) => `— ${e.title}${e.source.url ? `\n${e.source.url}` : ''}`),
  ].join('\n');
}
