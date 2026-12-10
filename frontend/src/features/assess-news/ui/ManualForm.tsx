'use client';

import { ArrowRight } from 'lucide-react';
import { useId, useRef, type ReactNode } from 'react';

import { cn } from '@/shared/lib';
import { Button } from '@/shared/ui';

import { oldestDate, today, type ManualNews } from '../lib/manual-news';

interface ManualFormProps {
  news: ManualNews;
  onNewsChange: (news: ManualNews) => void;
  problem: string | null;
  onSubmit: () => boolean;
}

const CONTROL =
  'w-full min-w-0 rounded-md bg-white/6 px-4 text-body text-white transition-colors placeholder:text-gray-500 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-orange';

function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn('flex min-w-0 flex-col gap-2', className)}>
      <span className="flex items-baseline gap-2 text-body-sm text-gray-300">
        {label}
        {hint ? <span className="text-caption text-gray-500">{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}

/** Новость по полям, как в редакторе сайта. Обязателен только заголовок. */
export function ManualForm({ news, onNewsChange, problem, onSubmit }: ManualFormProps) {
  const problemId = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const change = (part: Partial<ManualNews>) => onNewsChange({ ...news, ...part });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!onSubmit()) titleRef.current?.focus();
      }}
      noValidate
      className={cn(
        'grid gap-4 rounded-card border bg-graphite/60 p-4 backdrop-blur-xl transition-colors sm:grid-cols-[1fr_11rem_auto] sm:p-5',
        problem ? 'border-avariya' : 'border-white/12',
      )}
    >
      {/* Над полями: на телефоне форма выше экрана, под ней сообщение не видно */}
      {problem ? (
        <p id={problemId} role="alert" className="text-body-sm text-white sm:col-span-full">
          {problem}
        </p>
      ) : null}
      <Field label="Заголовок" className="sm:col-span-full">
        <input
          ref={titleRef}
          type="text"
          autoComplete="off"
          maxLength={300}
          value={news.title}
          onChange={(event) => change({ title: event.target.value })}
          placeholder="Что произошло и где"
          aria-required
          aria-invalid={Boolean(problem)}
          aria-describedby={problem ? problemId : undefined}
          className={cn(CONTROL, 'h-12')}
        />
      </Field>
      <Field label="Текст новости" hint="необязательно" className="sm:col-span-full">
        <textarea
          rows={2}
          value={news.text}
          onChange={(event) => change({ text: event.target.value })}
          placeholder="Подробности: последствия, сроки, кого касается"
          className={cn(
            CONTROL,
            'field-sizing-content max-h-40 min-h-20 resize-none [scrollbar-width:thin] [scrollbar-color:var(--color-gray-600)_transparent] py-3',
          )}
        />
      </Field>
      <Field label="Источник" hint="необязательно">
        <input
          type="text"
          autoComplete="off"
          maxLength={100}
          value={news.source}
          onChange={(event) => change({ source: event.target.value })}
          placeholder="Например, 24.kg"
          className={cn(CONTROL, 'h-12')}
        />
      </Field>
      <Field label="Дата публикации">
        <input
          type="date"
          min={oldestDate()}
          max={today()}
          value={news.date}
          onChange={(event) => change({ date: event.target.value })}
          className={cn(CONTROL, 'h-12 scheme-dark')}
        />
      </Field>
      <Button type="submit" className="h-12 self-end px-7 py-0">
        Оценить <ArrowRight aria-hidden className="size-5" />
      </Button>
    </form>
  );
}
