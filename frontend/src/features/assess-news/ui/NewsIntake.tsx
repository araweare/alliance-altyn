'use client';

import { useId } from 'react';

import { Tabs, type TabItem } from '@/shared/ui';

import { ASSESS_EXAMPLES } from '../config/examples';
import { manualProblem, requestFromFields, today, type ManualNews } from '../lib/manual-news';
import { parseInput, type NewsSubmission } from '../lib/read-submission';
import type { IntakeDraft, IntakeMode } from '../model/use-intake-draft';
import { ManualForm } from './ManualForm';
import { PasteForm } from './PasteForm';

const MODES: readonly TabItem<IntakeMode>[] = [
  { value: 'paste', label: 'Вставить новость' },
  { value: 'manual', label: 'Ввести вручную' },
];

interface NewsIntakeProps {
  draft: IntakeDraft;
  problem: string | null;
  onProblem: (problem: string | null) => void;
  onSubmit: (submission: NewsSubmission) => void;
  onFile: (file: File) => void;
  /** Курсор в поле: сцена собирает звено цепи */
  onFocusChange: (focused: boolean) => void;
}

/** Куда приносят новость: готовый текст, ссылка и файл либо поля. Файл можно и просто бросить на страницу. */
export function NewsIntake({
  draft,
  problem,
  onProblem,
  onSubmit,
  onFile,
  onFocusChange,
}: NewsIntakeProps) {
  const id = useId();
  const problemId = problem ? id : undefined;
  const { mode, value, manual } = draft;

  const submitPasted = () => {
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

  const fill = (news: ManualNews) => {
    draft.setManual(news);
    onProblem(null);
  };

  const submitManual = () => {
    const reason = manualProblem(manual);
    if (reason) onProblem(reason);
    else {
      const request = requestFromFields(manual);
      onSubmit({ kind: 'text', label: request.source ?? 'Введено вручную', request });
    }
    return !reason;
  };

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        items={MODES}
        value={mode}
        onChange={(next) => {
          draft.setMode(next);
          onProblem(null);
        }}
        onDark
        label="Как ввести новость"
        className="self-start rounded-button border border-white/12 bg-graphite/60 p-1 backdrop-blur-xl"
      />
      <div
        onFocus={() => onFocusChange(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) onFocusChange(false);
        }}
      >
        {mode === 'paste' ? (
          <PasteForm
            value={value}
            onValueChange={(next) => {
              draft.setValue(next);
              onProblem(null);
            }}
            problemId={problemId}
            onSubmit={submitPasted}
            onFile={onFile}
          />
        ) : (
          <ManualForm news={manual} onNewsChange={fill} problem={problem} onSubmit={submitManual} />
        )}
      </div>

      {problem && mode === 'paste' ? (
        <p id={id} role="alert" className="px-4 text-body-sm text-white">
          {problem}
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 text-body-sm text-gray-400">
          <span>{mode === 'paste' ? 'Примеры:' : 'Заполнить примером:'}</span>
          {ASSESS_EXAMPLES.map(({ label, request }) => (
            <button
              key={label}
              type="button"
              onClick={() =>
                mode === 'paste'
                  ? onSubmit({ kind: 'text', label: request.source ?? label, request })
                  : fill({ ...request, source: request.source ?? '', date: today() })
              }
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
