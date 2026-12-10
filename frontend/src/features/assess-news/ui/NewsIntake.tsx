'use client';

import { ArrowRight, FileUp, Link2 } from 'lucide-react';
import { useId, useRef, type FormEvent, type KeyboardEvent } from 'react';

import { cn } from '@/shared/lib';
import { Button } from '@/shared/ui';

import { ASSESS_EXAMPLES } from '../config/examples';
import { FILE_ACCEPT, parseInput, type NewsSubmission } from '../lib/read-submission';

interface NewsIntakeProps {
  value: string;
  onValueChange: (value: string) => void;
  problem: string | null;
  onProblem: (problem: string | null) => void;
  onSubmit: (submission: NewsSubmission) => void;
  onFile: (file: File) => void;
  /** Курсор в поле: сцена собирает звено цепи */
  onFocusChange: (focused: boolean) => void;
}

/** Куда приносят новость: текст или ссылка в поле либо файл. Файл можно и просто бросить на страницу. */
export function NewsIntake({
  value,
  onValueChange,
  problem,
  onProblem,
  onSubmit,
  onFile,
  onFocusChange,
}: NewsIntakeProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const problemId = useId();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const submission = parseInput(value);
    if (submission) onSubmit(submission);
    else {
      onProblem(
        value.trim()
          ? 'Слишком коротко для оценки. Вставьте заголовок целиком, текст новости или ссылку.'
          : 'Вставьте текст новости, ссылку на неё или выберите файл.',
      );
    }
  };

  // Enter отправляет, как в строке поиска; новая строка — через Shift
  const submitOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  return (
    <div className="flex flex-col gap-4">
      <form
        onSubmit={submit}
        noValidate
        className={cn(
          'flex flex-wrap items-center gap-2 rounded-card border bg-graphite/60 p-2 backdrop-blur-xl transition-colors',
          problem ? 'border-avariya' : 'border-white/12 focus-within:border-orange',
        )}
      >
        <label className="flex min-h-14 min-w-0 flex-1 basis-full items-center gap-3 pr-2 pl-4 sm:basis-0">
          <Link2 aria-hidden className="size-5 flex-none text-orange" />
          <span className="sr-only">Текст новости или ссылка на неё</span>
          <textarea
            rows={1}
            autoComplete="off"
            spellCheck={false}
            onKeyDown={submitOnEnter}
            value={value}
            onChange={(event) => {
              onValueChange(event.target.value);
              onProblem(null);
            }}
            onFocus={() => onFocusChange(true)}
            onBlur={() => onFocusChange(false)}
            placeholder="Вставьте текст новости или ссылку"
            aria-invalid={Boolean(problem)}
            aria-describedby={problem ? problemId : undefined}
            className="field-sizing-content max-h-40 w-full min-w-0 resize-none [scrollbar-width:thin] [scrollbar-color:var(--color-gray-600)_transparent] bg-transparent py-3 text-subtitle text-white outline-none placeholder:text-gray-500"
          />
        </label>
        <input
          ref={fileRef}
          type="file"
          accept={FILE_ACCEPT}
          aria-label="Файл с новостью"
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) onFile(file);
          }}
        />
        <Button
          variant="inverted"
          className="h-14 flex-1 px-6 sm:flex-none"
          icon={<FileUp className="size-5" />}
          onClick={() => fileRef.current?.click()}
        >
          Файл
        </Button>
        <Button type="submit" className="h-14 flex-1 px-7 sm:flex-none">
          Оценить <ArrowRight aria-hidden className="size-5" />
        </Button>
      </form>

      {problem ? (
        <p id={problemId} role="alert" className="px-4 text-body-sm text-white">
          {problem}
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 text-body-sm text-gray-400">
          <span>Примеры:</span>
          {ASSESS_EXAMPLES.map(({ label, request }) => (
            <button
              key={label}
              type="button"
              onClick={() => onSubmit({ kind: 'text', label: request.source ?? label, request })}
              className="cursor-pointer border-b border-white/25 text-gray-300 hover:border-yellow hover:text-yellow focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange"
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
