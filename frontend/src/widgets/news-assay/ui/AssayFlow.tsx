import { ArrowRight } from 'lucide-react';

import { DEPARTMENTS_BY_ID } from '@/entities/department';
import { ScoreDelta } from '@/entities/impact-index';
import type { AssessFlow } from '@/shared/api';
import { cn, formatScore, plural } from '@/shared/lib';

const DEPARTMENTS_SHOWN = 5;

/** К какому событию новость отнесли и почему индекс сдвинулся именно так. */
function explain({ cluster, index, articleId }: AssessFlow) {
  if (!cluster) {
    if (index.before === index.after) return 'Новость не касается компании и в индекс не входит.';
    return articleId
      ? 'Новость вошла в индекс.'
      : 'Так изменился бы индекс. Сервер не подключён, поэтому новость не сохранена.';
  }
  const count = `${cluster.articles} ${plural(cluster.articles, ['публикация', 'публикации', 'публикаций'])}`;
  if (cluster.isClosed && cluster.title) {
    return `Новость завершает историю «${cluster.title}». Её вклад сразу стал вдвое меньше и погаснет за пару дней.`;
  }
  if (cluster.joined === 'duplicate') {
    return `Об этом уже писали: «${cluster.title}». В событии теперь ${count}, но в индексе оно считается один раз.`;
  }
  if (cluster.joined === 'story') {
    return `Продолжение истории «${cluster.title}». В ней теперь ${count}, свежие весят больше.`;
  }
  return index.before === index.after
    ? 'Новое событие, но заметного влияния на компанию нет, поэтому индекс не изменился.'
    : 'Новое событие: похожих новостей в базе нет.';
}

/** Что новость сделала с индексом: компания до и после, затем подразделения. */
export function AssayFlow({ flow }: { flow: AssessFlow }) {
  const { index } = flow;
  const departments = flow.departments.filter(
    (d) => formatScore(d.before) !== formatScore(d.after),
  );
  const change = index.after - index.before;
  return (
    <section className="flex flex-col gap-5 rounded-lg bg-white/4 p-5">
      <div className="flex flex-col gap-3">
        <h3 className="text-body-sm text-gray-400">Индекс компании</h3>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-2 font-number tabular-nums">
          <span className="text-number-3 text-gray-400">
            <span className="sr-only">Было </span>
            {formatScore(index.before)}
          </span>
          <ArrowRight aria-hidden className="size-5 text-gray-500" />
          <span className="text-number-2 text-white">
            <span className="sr-only">Стало </span>
            {formatScore(index.after)}
          </span>
          {change ? <ScoreDelta value={change} className="text-h4" /> : null}
        </p>
        <p className="text-body-sm text-gray-300">
          {explain(flow)}
          {flow.ageDays && index.before !== index.after
            ? ` С публикации ${plural(flow.ageDays, ['прошёл', 'прошло', 'прошло'])} ${flow.ageDays} ${plural(flow.ageDays, ['день', 'дня', 'дней'])}, поэтому влияние уже ослабло.`
            : null}
        </p>
      </div>

      {departments.length ? (
        <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
          <h3 className="text-body-sm text-gray-400">Сильнее всего изменились</h3>
          <ul className="flex flex-col gap-2">
            {departments.slice(0, DEPARTMENTS_SHOWN).map(({ department, before, after }) => (
              <li key={department} className="flex items-baseline gap-3 text-body-sm">
                <span className="min-w-0 flex-1 truncate text-gray-300">
                  {DEPARTMENTS_BY_ID[department].short}
                </span>
                <span className="flex items-baseline gap-2 font-number tabular-nums">
                  <span className="text-gray-500">{formatScore(before)}</span>
                  <ArrowRight aria-hidden className="size-3 self-center text-gray-600" />
                  <span
                    className={cn(
                      'w-10 text-right text-body',
                      after < before ? 'text-avariya' : 'text-norma',
                    )}
                  >
                    {formatScore(after)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
