import { ImpactMark, SourceLink, topRisk, type NewsEvent } from '@/entities/event';
import { cn, formatTime, plural } from '@/shared/lib';

/**
 * Запись журнала. Размер заголовка показывает силу влияния, как в газете.
 * Кнопка — сам заголовок, а нажать можно на всю запись (after:inset-0). Ссылка лежит поверх неё:
 * вкладывать ссылку в кнопку нельзя.
 */
export function FeedRow({ event, onOpen }: { event: NewsEvent; onOpen: (id: string) => void }) {
  const risk = topRisk(event);
  const lead = Math.abs(event.impact) >= 2;
  return (
    <article className="group relative grid gap-x-8 gap-y-1 py-5 sm:grid-cols-[3rem_minmax(0,1fr)]">
      <time
        dateTime={event.publishedAt}
        className={cn('text-body-sm text-gray-500', lead ? 'sm:pt-1.5' : 'sm:pt-0.5')}
      >
        {formatTime(event.publishedAt)}
      </time>
      <div className="flex min-w-0 flex-col gap-2">
        <h3 className={cn('text-balance', lead ? 'text-h3' : 'text-subtitle')}>
          <button
            type="button"
            onClick={() => onOpen(event.id)}
            className={cn(
              'cursor-pointer text-left transition-colors duration-150 outline-none group-hover:text-yellow',
              'after:absolute after:-inset-x-4 after:inset-y-0 after:rounded-md focus-visible:after:outline-2 focus-visible:after:outline-orange',
              event.impact ? 'text-white' : 'text-gray-400',
            )}
          >
            {event.title}
          </button>
        </h3>
        {event.impact ? (
          <p className="line-clamp-2 text-body text-gray-400">{event.explanation}</p>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-0.5 text-body-sm text-gray-500">
          {event.impact ? <ImpactMark value={event.impact} className="text-gray-300" /> : null}
          {risk ? <span>{risk.label}</span> : null}
          {/* Поля увеличивают область нажатия пальцем и не сдвигают строку */}
          <SourceLink
            source={event.source}
            className="relative z-1 -my-2 py-2 text-gray-400 decoration-white/25 hover:text-yellow"
          />
          {event.articles ? (
            <span>
              {event.articles.length}{' '}
              {plural(event.articles.length, ['публикация', 'публикации', 'публикаций'])}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
