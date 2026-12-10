'use client';

import { Check, Copy, RotateCcw, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { DEPARTMENTS_BY_ID } from '@/entities/department';
import { SourceLink } from '@/entities/event';
import { ScoreDelta } from '@/entities/impact-index';
import { useOpenEvent } from '@/features/open-event';
import { useMediaQuery } from '@/shared/lib';
import { Button } from '@/shared/ui';

import { DEADLINE, taskText, type AdviceItem } from '../model/advice-item';

/** На телефоне открывает системное меню «Поделиться», на компьютере копирует текст. */
function SendTask({ item }: { item: AdviceItem }) {
  const touch = useMediaQuery('(pointer: coarse)');
  const share = touch && typeof navigator !== 'undefined' && 'share' in navigator;
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (status === 'idle') return;
    const timer = setTimeout(() => setStatus('idle'), 2500);
    return () => clearTimeout(timer);
  }, [status]);

  const send = async () => {
    const text = taskText(item);
    if (share) {
      // Человек закрыл меню — это не ошибка
      await navigator.share({ text }).catch(() => undefined);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
  };

  const label = share ? 'Отправить задачу' : 'Скопировать задачу';
  return (
    <Button
      variant="inverted"
      size="small"
      className="px-5"
      onClick={send}
      icon={
        status === 'copied' ? (
          <Check className="size-4" />
        ) : share ? (
          <Share2 className="size-4" />
        ) : (
          <Copy className="size-4" />
        )
      }
    >
      <span aria-live="polite">
        {status === 'copied'
          ? 'Скопировано'
          : status === 'failed'
            ? 'Не удалось скопировать'
            : label}
      </span>
    </Button>
  );
}

/** Что и как сделать, кто отвечает, почему и на каких новостях это основано. */
export function AdviceDetails({ item, onToggle }: { item: AdviceItem; onToggle: () => void }) {
  const openEvent = useOpenEvent();
  const { advice: r, basis, influence } = item;
  const done = item.doneOrder !== null;
  const [owner, ...helpers] = r.departments.map((id) => DEPARTMENTS_BY_ID[id]);

  return (
    <div className="flex flex-col gap-8">
      <p className="text-subtitle text-gray-300">{r.how}</p>

      <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-6 gap-y-4 text-body-sm">
        {owner ? (
          <>
            <dt className="text-gray-500">Отвечает</dt>
            <dd className="text-gray-300">
              {owner.name}
              {helpers.length ? (
                <span className="mt-0.5 block text-gray-500">
                  Участвуют: {helpers.map((d) => d.short).join(', ')}
                </span>
              ) : null}
            </dd>
          </>
        ) : null}
        <dt className="text-gray-500">Срок</dt>
        <dd className={r.urgency === 'now' ? 'text-orange' : 'text-gray-300'}>
          {DEADLINE[r.urgency]}
        </dd>
        <dt className="text-gray-500">Почему</dt>
        <dd className="text-gray-300">{r.rationale}</dd>
        {basis.length ? (
          <>
            <dt className="text-gray-500">Новости</dt>
            <dd>
              <ul className="flex flex-col gap-4">
                {basis.map((event) => (
                  <li key={event.id} className="flex flex-col items-start gap-1">
                    <button
                      type="button"
                      onClick={() => openEvent(event.id)}
                      className="cursor-pointer rounded-xs text-left text-gray-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange"
                    >
                      {event.title}
                    </button>
                    <SourceLink source={event.source} className="-my-1 py-1 text-caption" />
                  </li>
                ))}
              </ul>
            </dd>
            <dt className="text-gray-500">Индекс</dt>
            <dd className="text-gray-300">
              Эти события сдвигают его примерно на <ScoreDelta value={influence} digits={2} />
            </dd>
          </>
        ) : null}
      </dl>

      <div className="flex flex-wrap gap-3">
        <SendTask item={item} />
        <Button
          variant="inverted"
          size="small"
          className="bg-transparent px-5 text-gray-400 hover:text-white"
          onClick={onToggle}
          icon={done ? <RotateCcw className="size-4" /> : <Check className="size-4" />}
        >
          {done ? 'Вернуть в работу' : 'Отметить сделанным'}
        </Button>
      </div>
    </div>
  );
}
