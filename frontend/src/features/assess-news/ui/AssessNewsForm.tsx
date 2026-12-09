'use client';

import { useMutation } from '@tanstack/react-query';
import { CircleAlert } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';

import { DEPARTMENTS_BY_ID } from '@/entities/department';
import { EventDetails } from '@/entities/event';
import { api, type AssessFallback, type AssessRequest } from '@/shared/api';
import { cn } from '@/shared/lib';
import { Button, Skeleton } from '@/shared/ui';

import { ASSESS_EXAMPLES } from '../config/examples';

const EMPTY: AssessRequest = { title: '', text: '', source: '' };

/** Почему оценили правила, а не LLM: говорим прямо, чтобы оценку не приняли за модельную */
const FALLBACK_NOTICE: Record<AssessFallback, string> = {
  quota:
    'Бесплатные токены LLM пока закончились. Новость оценили правила по ключевым словам, лимит восстановится позже.',
  unavailable: 'LLM сейчас не отвечает. Новость оценили правила по ключевым словам.',
  'not-configured':
    'LLM не подключена: не задан ключ Gemini. Новость оценили правила по ключевым словам.',
};

const FIELD =
  'w-full rounded-md bg-white/6 px-4 py-3 text-body text-white placeholder:text-gray-500 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-orange';

/** Новость на вход — оценка на выход: тот же путь, что проходит каждая собранная новость. */
export function AssessNewsForm() {
  const [form, setForm] = useState<AssessRequest>(EMPTY);
  const resultRef = useRef<HTMLElement>(null);
  const mutation = useMutation({
    mutationFn: (request: AssessRequest) => api.assess(request),
    // На узком экране результат под формой: показываем его, а не оставляем за краем
    onSuccess: () => resultRef.current?.scrollIntoView({ block: 'nearest' }),
  });

  const set = (key: keyof AssessRequest) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.title.trim() || !form.text.trim()) return;
    mutation.mutate({
      ...form,
      source: form.source?.trim() || undefined,
      publishedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="grid gap-x-16 gap-y-12 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <form onSubmit={submit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <span className="text-body-sm text-gray-500">Подставить пример</span>
          <div className="flex flex-wrap gap-2">
            {ASSESS_EXAMPLES.map((example) => (
              <button
                key={example.label}
                type="button"
                onClick={() => {
                  setForm({ ...EMPTY, ...example.request });
                  mutation.reset();
                }}
                className="h-9 cursor-pointer rounded-pill border border-white/15 px-4 text-body-sm text-gray-300 hover:border-white/40 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
              >
                {example.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex flex-col gap-2">
          <span className="text-body-sm text-gray-300">Заголовок</span>
          <input
            required
            value={form.title}
            onChange={(e) => set('title')(e.target.value)}
            placeholder="Например: на перевале Өтмөк сошёл сель"
            className={FIELD}
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-body-sm text-gray-300">Текст новости</span>
          <textarea
            required
            rows={8}
            value={form.text}
            onChange={(e) => set('text')(e.target.value)}
            placeholder="Вставьте текст целиком: чем больше подробностей, тем точнее оценка"
            className={cn(FIELD, 'resize-y')}
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-body-sm text-gray-300">Источник, если известен</span>
          <input
            value={form.source ?? ''}
            onChange={(e) => set('source')(e.target.value)}
            placeholder="24.kg, МЧС КР, Reuters"
            className={FIELD}
          />
        </label>
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Оцениваем' : 'Оценить новость'}
          </Button>
          {mutation.isError ? (
            <span className="text-body-sm text-avariya">
              Не удалось получить оценку. Проверьте связь с сервером и попробуйте ещё раз.
            </span>
          ) : null}
        </div>
      </form>

      <section
        ref={resultRef}
        aria-live="polite"
        className="scroll-mt-32 rounded-lg bg-white/3 p-8"
      >
        {mutation.data ? (
          <div className="flex flex-col gap-6">
            {mutation.data.fallback ? (
              <p
                role="status"
                className="flex gap-3 rounded-md bg-yellow-soft px-4 py-3 text-body-sm text-ink"
              >
                <CircleAlert aria-hidden className="mt-0.5 size-4 flex-none text-orange" />
                {FALLBACK_NOTICE[mutation.data.fallback]}
              </p>
            ) : null}
            <EventDetails
              event={mutation.data}
              departments={mutation.data.departments.map((id) => DEPARTMENTS_BY_ID[id].name)}
            />
          </div>
        ) : mutation.isPending ? (
          <div className="flex flex-col gap-4">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : (
          <div className="flex h-full min-h-64 flex-col justify-center gap-3">
            <h2 className="text-h4 text-white">Здесь появится оценка</h2>
            <p className="max-w-md text-body text-gray-400">
              Система определит тональность, пять категорий риска, влияние на компанию от −5 до +5,
              объяснит оценку и назовёт подразделения, которых это касается.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
