'use client';

import { CircleAlert, Cpu } from 'lucide-react';
import type { Ref } from 'react';

import { DEPARTMENTS_BY_ID } from '@/entities/department';
import { METHOD_LABELS, RiskBars, SCOPE_LABELS } from '@/entities/event';
import type { AssessFallback, AssessResult } from '@/shared/api';
import { formatPercent } from '@/shared/lib';
import { Button, Tag } from '@/shared/ui';

import { AssayFlow } from './AssayFlow';

/** Почему оценили правила, а не LLM: говорим прямо, чтобы оценку не приняли за модельную */
const FALLBACK_NOTICE: Record<AssessFallback, string> = {
  quota:
    'Бесплатные токены LLM пока закончились. Новость оценили правила по ключевым словам, лимит восстановится позже.',
  unavailable: 'LLM сейчас не отвечает. Новость оценили правила по ключевым словам.',
  'not-configured':
    'Новость оценили правила по ключевым словам. LLM и сервер со своей моделью здесь не подключены.',
};

interface AssayResultProps {
  event: AssessResult;
  /** Убрать новость из индекса; нет, если она не сохранена */
  onRemove?: () => void;
  removal: 'idle' | 'pending' | 'error' | 'success';
  onReset: () => void;
  headingRef: Ref<HTMLHeadingElement>;
}

/** Разбор новости рядом со слитком: что случилось, почему такая оценка, кого касается. */
export function AssayResult({ event, onRemove, removal, onReset, headingRef }: AssayResultProps) {
  const notice = event.fallback ? FALLBACK_NOTICE[event.fallback] : null;
  return (
    <>
      <div className="flex [scrollbar-width:thin] [scrollbar-color:var(--color-gray-600)_transparent] flex-col gap-8 p-6 lg:p-8 xl:min-h-0 xl:flex-1 xl:overflow-x-hidden xl:overflow-y-auto">
        {notice ? (
          <p
            role="status"
            className="flex gap-3 rounded-md bg-yellow-soft px-4 py-3 text-body-sm text-ink"
          >
            <CircleAlert aria-hidden className="mt-0.5 size-4 flex-none text-orange" />
            {notice}
          </p>
        ) : null}

        <header className="flex flex-col gap-3">
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-body-sm text-gray-400">
            <span>{event.source.name}</span>
            <span>{event.geo?.place ?? SCOPE_LABELS[event.scope]}</span>
          </p>
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-h3 text-balance text-white outline-none"
          >
            {event.title}
          </h2>
          <p className="text-body text-gray-300">{event.explanation}</p>
        </header>

        {event.flow ? <AssayFlow flow={event.flow} /> : null}

        <section className="flex flex-col gap-4">
          <h3 className="text-body-sm text-gray-400">Категории риска</h3>
          <RiskBars risks={event.risks} />
        </section>

        {event.departments.length ? (
          <section className="flex flex-col gap-4">
            <h3 className="text-body-sm text-gray-400">Кого касается</h3>
            <div className="flex flex-wrap gap-2">
              {event.departments.map((id) => (
                <Tag key={id} variant="muted" className="leading-tight whitespace-normal">
                  {DEPARTMENTS_BY_ID[id].name}
                </Tag>
              ))}
            </div>
          </section>
        ) : null}

        <p className="flex items-center gap-3 text-body-sm text-gray-400">
          <Cpu aria-hidden className="size-4 flex-none" />
          Оценили: {event.assessment.methods.map((method) => METHOD_LABELS[method]).join(', ')}.
          Уверенность {formatPercent(event.assessment.confidence)}
        </p>
      </div>
      <div className="flex flex-col gap-2 border-t border-white/10 p-4">
        <Button variant="outline" className="w-full" onClick={onReset}>
          Проверить другую новость
        </Button>
        {removal === 'success' ? (
          <p role="status" className="py-2 text-center text-body-sm text-gray-400">
            Новость убрана, индекс вернулся к прежнему значению.
          </p>
        ) : onRemove ? (
          <Button
            variant="text"
            className="self-center text-body-sm text-gray-400 normal-case"
            onClick={onRemove}
            disabled={removal === 'pending'}
          >
            {removal === 'error'
              ? 'Не получилось, попробовать ещё раз'
              : 'Убрать эту новость из индекса'}
          </Button>
        ) : null}
      </div>
    </>
  );
}
