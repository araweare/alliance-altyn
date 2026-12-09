'use client';

import { CircleAlert, Cpu } from 'lucide-react';
import type { Ref } from 'react';

import { DEPARTMENTS_BY_ID } from '@/entities/department';
import { METHOD_LABELS, RiskBars, SCOPE_LABELS } from '@/entities/event';
import type { AssessOutcome } from '@/features/assess-news';
import type { AssessFallback } from '@/shared/api';
import { formatPercent } from '@/shared/lib';
import { Button, Tag } from '@/shared/ui';

/** Почему оценили правила, а не LLM: говорим прямо, чтобы оценку не приняли за модельную */
const FALLBACK_NOTICE: Record<AssessFallback, string> = {
  quota:
    'Бесплатные токены LLM пока закончились. Новость оценили правила по ключевым словам, лимит восстановится позже.',
  unavailable: 'LLM сейчас не отвечает. Новость оценили правила по ключевым словам.',
  'not-configured':
    'LLM не подключена: не задан ключ Gemini. Новость оценили правила по ключевым словам.',
};

const SAMPLE_NOTICE =
  'Чтение ссылок и документов ещё подключаем. Пока показываем разбор примера, а не вашего источника.';

interface AssayResultProps {
  outcome: AssessOutcome;
  onReset: () => void;
  headingRef: Ref<HTMLHeadingElement>;
}

/** Разбор новости рядом со слитком: что случилось, почему такая оценка, кого касается. */
export function AssayResult({
  outcome: { event, isSample },
  onReset,
  headingRef,
}: AssayResultProps) {
  const notice = isSample ? SAMPLE_NOTICE : event.fallback ? FALLBACK_NOTICE[event.fallback] : null;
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
      <div className="border-t border-white/10 p-4">
        <Button variant="outline" className="w-full" onClick={onReset}>
          Проверить другую новость
        </Button>
      </div>
    </>
  );
}
