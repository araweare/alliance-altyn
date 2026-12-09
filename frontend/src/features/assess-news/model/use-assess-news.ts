'use client';

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { api, type AssessResult } from '@/shared/api';

import { readSubmission, type NewsSubmission } from '../lib/read-submission';

export interface AssessOutcome {
  event: AssessResult;
  /** Источник пока не умеем читать: показан разбор примера */
  isSample: boolean;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Проверка одной новости: источник → текст → оценка.
 * @param minDuration сколько длится разбор на экране, даже если ответ пришёл раньше, мс
 */
export function useAssessNews(minDuration: number) {
  const [submission, setSubmission] = useState<NewsSubmission | null>(null);
  const mutation = useMutation({
    mutationFn: async (source: NewsSubmission): Promise<AssessOutcome> => {
      const started = performance.now();
      const { request, isSample } = await readSubmission(source);
      const event = await api.assess({ ...request, publishedAt: new Date().toISOString() });
      await wait(Math.max(0, minDuration - (performance.now() - started)));
      return { event, isSample };
    },
  });

  const phase: 'idle' | 'processing' | 'done' = mutation.isPending
    ? 'processing'
    : mutation.isSuccess
      ? 'done'
      : 'idle';

  return {
    phase,
    submission,
    outcome: mutation.data ?? null,
    failed: mutation.isError,
    submit: (source: NewsSubmission) => {
      setSubmission(source);
      mutation.mutate(source);
    },
    reset: () => {
      setSubmission(null);
      mutation.reset();
    },
  };
}
