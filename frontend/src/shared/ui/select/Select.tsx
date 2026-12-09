'use client';

import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

import { cn } from '@/shared/lib';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  /** Пояснение мелким шрифтом справа */
  hint?: string;
}

interface SelectProps<T extends string> {
  options: readonly SelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Подпись для экранных дикторов */
  label: string;
  /** Иконка слева от значения */
  icon?: React.ReactNode;
  className?: string;
  /** Выравнивание выпадающего списка */
  align?: 'left' | 'right';
}

/** Выпадающий список: открывается кликом, Enter, пробелом или стрелками; закрывается Esc и кликом мимо. */
export function Select<T extends string>({
  options,
  value,
  onChange,
  label,
  icon,
  className,
  align = 'left',
}: SelectProps<T>) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const [active, setActive] = useState(selectedIndex);
  const current = options[selectedIndex];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const openList = () => {
    setActive(selectedIndex);
    setOpen(true);
  };

  const choose = (index: number) => {
    const option = options[index];
    if (option) onChange(option.value);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        openList();
      }
      return;
    }
    if (event.key === 'Escape' || event.key === 'Tab') {
      setOpen(false);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((i) => Math.min(options.length - 1, i + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActive(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActive(options.length - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(active);
    }
  };

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={cn(
          'flex h-11 w-full cursor-pointer items-center gap-2 rounded-md bg-white/6 px-4 text-left text-body-sm text-white transition-colors duration-150',
          'hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange',
          open && 'bg-white/10',
        )}
      >
        {icon ? <span className="flex-none text-gray-500">{icon}</span> : null}
        <span className="min-w-0 flex-1 truncate">{current?.label}</span>
        <ChevronDown
          aria-hidden
          className={cn(
            'size-4 flex-none text-gray-500 transition-transform duration-150',
            open && 'rotate-180',
          )}
        />
      </button>

      {open ? (
        <ul
          ref={listRef}
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className={cn(
            'absolute top-[calc(100%+8px)] z-50 max-h-80 w-max max-w-[calc(100vw-2*var(--page-x))] min-w-full overflow-y-auto overscroll-contain rounded-md border border-white/10 bg-graphite p-1.5 shadow-lg',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {options.map((option, index) => {
            const selected = option.value === value;
            return (
              <li
                key={option.value}
                id={`${id}-${index}`}
                data-index={index}
                role="option"
                aria-selected={selected}
                onPointerEnter={() => setActive(index)}
                onClick={() => choose(index)}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-sm px-3 py-2.5 text-body-sm text-gray-300',
                  index === active && 'bg-white/8 text-white',
                  selected && 'text-white',
                )}
              >
                <Check
                  aria-hidden
                  className={cn('size-4 flex-none text-yellow', !selected && 'invisible')}
                />
                <span className="flex-1">{option.label}</span>
                {option.hint ? (
                  <span className="text-caption text-gray-500">{option.hint}</span>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
