'use client';

import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react';
import Image from 'next/image';
import { useRef, type ComponentProps } from 'react';

import { cn } from '@/shared/lib';
import { Button } from '@/shared/ui';

import { DECK_URL, SLIDES } from '../config/slides';
import { useSlideShow } from '../model/use-slide-show';

function IconButton({ className, ...rest }: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={cn(
        'flex size-11 cursor-pointer items-center justify-center rounded-md text-white transition-colors duration-150 hover:bg-white/8',
        'focus-visible:outline-2 focus-visible:outline-orange',
        'disabled:cursor-default disabled:text-gray-600 disabled:hover:bg-transparent',
        className,
      )}
      {...rest}
    />
  );
}

/** Презентация на сайте: сцена со слайдом, показ на весь экран и миниатюры. */
export function SlideDeck() {
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const show = useSlideShow(stageRef, frameRef);
  const slide = SLIDES[show.index]!;

  const pager = (
    <>
      <IconButton aria-label="Предыдущий слайд" onClick={show.prev} disabled={show.isFirst}>
        <ChevronLeft className="size-5" />
      </IconButton>
      <span className="min-w-16 text-center font-number text-body text-white tabular-nums">
        {show.index + 1} / {SLIDES.length}
      </span>
      <IconButton aria-label="Следующий слайд" onClick={show.next} disabled={show.isLast}>
        <ChevronRight className="size-5" />
      </IconButton>
    </>
  );

  return (
    <section aria-label="Презентация" className="flex flex-col gap-6">
      {/* Ширина сцены ограничена высотой окна, чтобы слайд и кнопки помещались без прокрутки */}
      <div className="flex w-full max-w-[max(20rem,calc((100dvh-16rem)*16/9))] flex-col gap-4">
        <div
          ref={stageRef}
          className={cn(
            'overflow-hidden bg-black',
            show.showing ? 'fixed inset-0 z-50' : 'relative aspect-video rounded-card',
            show.idle && 'cursor-none',
          )}
        >
          <iframe
            ref={frameRef}
            src={DECK_URL}
            onLoad={show.onFrameLoad}
            title={`Слайд ${show.index + 1}: ${slide.title}`}
            tabIndex={-1}
            className="pointer-events-none absolute inset-0 size-full border-0"
          />
          {/* Клик по левой трети — назад, по остальному — вперёд */}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={show.prev}
            className="absolute inset-y-0 left-0 w-1/3 cursor-[inherit]"
          />
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={show.next}
            className="absolute inset-y-0 right-0 w-2/3 cursor-[inherit]"
          />
          {show.showing ? (
            <div
              className={cn(
                'absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-button bg-ink/90 p-1.5 transition-opacity duration-450',
                show.idle ? 'pointer-events-none opacity-0' : 'opacity-100',
              )}
            >
              {pager}
              <IconButton aria-label="Закончить показ" onClick={show.stop}>
                <X className="size-5" />
              </IconButton>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button
            size="small"
            className="px-6"
            icon={<Play className="size-4" />}
            onClick={show.start}
          >
            Показать
          </Button>
          <div className="flex items-center">{pager}</div>
          <p aria-live="polite" className="min-w-0 flex-1 truncate text-body-sm text-gray-500">
            {slide.title}
          </p>
        </div>
      </div>

      <ol className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {SLIDES.map((item, i) => (
          <li key={item.thumb}>
            <button
              type="button"
              onClick={() => show.go(i)}
              aria-label={`Слайд ${i + 1}: ${item.title}`}
              aria-current={i === show.index ? 'true' : undefined}
              className={cn(
                'block w-full cursor-pointer overflow-hidden rounded-md transition-shadow duration-150',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange',
                i === show.index
                  ? 'shadow-[0_0_0_3px_var(--color-yellow)]'
                  : 'hover:shadow-[0_0_0_2px_var(--color-gray-600)]',
              )}
            >
              <Image src={item.thumb} alt="" width={640} height={360} className="h-auto w-full" />
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
