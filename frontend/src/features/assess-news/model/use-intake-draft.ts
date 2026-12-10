'use client';

import { useCallback, useState } from 'react';

import { EMPTY_NEWS, today, type ManualNews } from '../lib/manual-news';

export type IntakeMode = 'paste' | 'manual';

/** Черновик на странице проверки: переживает переключение способа ввода и неудачную отправку. */
export function useIntakeDraft() {
  const [mode, setMode] = useState<IntakeMode>('paste');
  const [value, setValue] = useState('');
  const [manual, setManual] = useState<ManualNews>(EMPTY_NEWS);

  return {
    mode,
    /** Дату подставляем при открытии полей, а не в рендере: страница собирается заранее */
    setMode: useCallback((next: IntakeMode) => {
      setMode(next);
      if (next === 'manual') setManual((news) => ({ ...news, date: news.date || today() }));
    }, []),
    value,
    setValue,
    manual,
    setManual,
    isEmpty: mode === 'paste' ? !value.trim() : !manual.title.trim() && !manual.text.trim(),
    clear: useCallback(() => {
      setValue('');
      setManual((news) => ({ ...EMPTY_NEWS, date: news.date && today() }));
    }, []),
  };
}

export type IntakeDraft = ReturnType<typeof useIntakeDraft>;
