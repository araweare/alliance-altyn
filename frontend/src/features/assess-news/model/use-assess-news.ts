'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { api, type AssessResult } from '@/shared/api';

import { ReadError, readSubmission, type NewsSubmission } from '../lib/read-submission';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Проверка одной новости: источник → текст → оценка.
 * @param minDuration сколько длится разбор на экране, даже если ответ пришёл раньше, мс
 */
export function useAssessNews(minDuration: number) {
  const queryClient = useQueryClient();
  const [submission, setSubmission] = useState<NewsSubmission | null>(null);
  const mutation = useMutation({
    mutationFn: async (source: NewsSubmission): Promise<AssessResult> => {
      const started = performance.now();
      const request = await readSubmission(source);
      const event = await api.assess({
        ...request,
        publishedAt: request.publishedAt ?? new Date().toISOString(),
      });
      await wait(Math.max(0, minDuration - (performance.now() - started)));
      return event;
    },
    // Новость вошла в индекс: обзор, лента и советы должны её увидеть
    onSuccess: () => queryClient.invalidateQueries(),
  });
  const removal = useMutation({
    mutationFn: (articleId: number) => api.removeAssessed(articleId),
    onSuccess: () => queryClient.invalidateQueries(),
  });

  const phase: 'idle' | 'processing' | 'done' = mutation.isPending
    ? 'processing'
    : mutation.isSuccess
      ? 'done'
      : 'idle';

  return {
    phase,
    submission,
    event: mutation.data ?? null,
    /** Почему не получилось, словами для человека */
    problem: !mutation.error
      ? null
      : mutation.error instanceof ReadError
        ? mutation.error.message
        : 'Не удалось получить оценку. Проверьте связь с сервером и попробуйте ещё раз.',
    /** Убрать проверенную новость из индекса */
    remove: removal.mutate,
    removal: removal.status,
    submit: (source: NewsSubmission) => {
      setSubmission(source);
      mutation.mutate(source);
    },
    reset: () => {
      setSubmission(null);
      mutation.reset();
      removal.reset();
    },
  };
}
