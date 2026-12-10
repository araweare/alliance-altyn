'use client';

import { ArrowRight, FileUp, Link2 } from 'lucide-react';
import { useRef, type KeyboardEvent } from 'react';

import { cn } from '@/shared/lib';
import { Button } from '@/shared/ui';

import { FILE_ACCEPT } from '../lib/read-submission';

interface PasteFormProps {
  value: string;
  onValueChange: (value: string) => void;
  /** id сообщения об ошибке, если оно есть */
  problemId?: string;
  onSubmit: () => void;
  onFile: (file: File) => void;
}

/** Одно поле на всё: текст или ссылка, рядом кнопка файла. */
export function PasteForm({ value, onValueChange, problemId, onSubmit, onFile }: PasteFormProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  // Enter отправляет, как в строке поиска; новая строка — через Shift
  const submitOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      noValidate
      className={cn(
        'flex flex-wrap items-center gap-2 rounded-card border bg-graphite/60 p-2 backdrop-blur-xl transition-colors',
        problemId ? 'border-avariya' : 'border-white/12 focus-within:border-orange',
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
          onChange={(event) => onValueChange(event.target.value)}
          placeholder="Вставьте текст новости или ссылку"
          aria-invalid={Boolean(problemId)}
          aria-describedby={problemId}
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
  );
}
