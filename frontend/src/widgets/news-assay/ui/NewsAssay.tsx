'use client';

import { AnimatePresence, motion } from 'motion/react';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  fileProblem,
  NewsIntake,
  useAssessNews,
  useIntakeDraft,
  type NewsSubmission,
} from '@/features/assess-news';
import { BRAND_MOTION } from '@/shared/config';
import { cn, useMediaQuery, useWebGL } from '@/shared/lib';

import type { AssaySceneState } from '../model/rig';
import { ASSAY_STEPS, AssayProgress, useAssayStep } from './AssayProgress';
import { AssayResult } from './AssayResult';
import { ImpactHeadline } from './ImpactHeadline';
import { StageGrid, type StageFrame } from './StageGrid';

const AssayScene = dynamic(() => import('./AssayScene').then((module) => module.AssayScene), {
  ssr: false,
});

type Layout = 'phone' | 'tablet' | 'wide';

/** Где геосетка держит в рамке лист, воронку и слиток: доли ширины и высоты сцены */
const FRAMES: Record<Layout, Record<AssaySceneState['phase'], StageFrame>> = {
  wide: {
    idle: { left: 0.53, right: 0.81, top: 0.045, bottom: 0.55 },
    processing: { left: 0.44, right: 0.76, top: 0.045, bottom: 0.74 },
    done: { left: 0.27, right: 0.49, top: 0.045, bottom: 0.55 },
  },
  tablet: {
    idle: { left: 0.48, right: 0.86, top: 0.045, bottom: 0.55 },
    processing: { left: 0.4, right: 0.8, top: 0.045, bottom: 0.74 },
    done: { left: 0.41, right: 0.71, top: 0.045, bottom: 0.55 },
  },
  phone: {
    idle: { left: 0.2, right: 0.8, top: 0.23, bottom: 0.61 },
    processing: { left: 0.2, right: 0.8, top: 0.3, bottom: 0.76 },
    done: { left: 0.54, right: 0.88, top: 0.07, bottom: 0.5 },
  },
};

const STEP_MS = 1300;
/** Панель результата на широком экране: ширина и отступ от края, px */
const PANEL = { width: 448, gap: 24 };

const fade = (delay = 0) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.45, delay, ease: BRAND_MOTION.ease } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.25, ease: BRAND_MOTION.ease } },
});

/** Файл, который бросают или вставляют из буфера, ловим на всём окне, а не только над сценой. */
function useFileDrop(enabled: boolean, onFile: (file: File) => void) {
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    // dragenter и dragleave приходят и от вложенных элементов, поэтому считаем глубину
    let depth = 0;
    const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;
    const enter = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth += 1;
      if (enabled) setDragging(true);
    };
    const leave = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    // Без preventDefault браузер открыл бы файл вместо страницы
    const over = (event: DragEvent) => {
      if (hasFiles(event)) event.preventDefault();
    };
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setDragging(false);
      const file = event.dataTransfer?.files[0];
      if (file && enabled) onFile(file);
    };
    const paste = (event: ClipboardEvent) => {
      const file = event.clipboardData?.files[0];
      if (!file || !enabled) return;
      event.preventDefault();
      onFile(file);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    window.addEventListener('paste', paste);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
      window.removeEventListener('paste', paste);
    };
  }, [enabled, onFile]);

  return dragging && enabled;
}

/**
 * «Проверить новость» как пробирный анализ: новость бросают в карьер, она рассыпается в золотую
 * пыль, а на выходе слиток с оценкой. Сцена — фон, все действия доступны и без неё.
 */
export function NewsAssay() {
  const animated = !useMediaQuery('(prefers-reduced-motion: reduce)');
  const wide = useMediaQuery('(min-width: 1280px)');
  const phone = useMediaQuery('(max-width: 767px)');
  const layout: Layout = wide ? 'wide' : phone ? 'phone' : 'tablet';
  const webgl = useWebGL();
  const [ready, setReady] = useState(false);

  const draft = useIntakeDraft();
  const [problem, setProblem] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);

  const {
    phase,
    submission,
    event,
    problem: failure,
    submit,
    reset,
    remove,
    removal,
  } = useAssessNews(ASSAY_STEPS.length * (animated ? STEP_MS : STEP_MS / 3));
  const stepDuration = animated ? STEP_MS : STEP_MS / 3;
  const step = useAssayStep(phase === 'processing', stepDuration);

  const send = useCallback(
    (source: NewsSubmission) => {
      setProblem(null);
      setFocused(false);
      submit(source);
    },
    [submit],
  );
  const sendFile = useCallback(
    (file: File) => {
      const reason = fileProblem(file);
      if (reason) setProblem(reason);
      else send({ kind: 'file', label: file.name, file });
    },
    [send],
  );
  const dragging = useFileDrop(phase === 'idle', sendFile);

  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (phase === 'done') heading.current?.focus({ preventScroll: true });
  }, [phase]);

  const impact = event?.impact ?? null;
  const articleId = event?.flow?.articleId;
  const linking = focused || !draft.isEmpty;
  const scene = useMemo<AssaySceneState>(
    () => ({ phase, linking, dragging, impact }),
    [phase, linking, dragging, impact],
  );

  const startOver = () => {
    draft.clear();
    reset();
  };

  return (
    <div className="relative -mx-(--page-x) -mt-(--page-top) -mb-24 bg-ink">
      <section
        aria-label="Проверка новости"
        className={cn(
          'relative flex flex-col overflow-hidden px-(--page-x) pt-10 pb-8 lg:pt-14',
          // Высота шапки сайта вычтена: сцена занимает ровно остаток экрана.
          // На узком экране результат идёт следом, поэтому сцену укорачиваем и он виден сразу
          phase === 'done' && !wide
            ? 'min-h-[60dvh]'
            : 'min-h-[calc(100dvh-11.4rem)] lg:min-h-[max(calc(100dvh-5.4rem),37.5rem)]',
        )}
      >
        <StageGrid frame={FRAMES[layout][phase]} />
        {webgl ? (
          <div
            aria-hidden
            className={cn(
              'absolute inset-0 opacity-0 transition-opacity duration-1000 ease-standard',
              ready && 'opacity-100',
            )}
          >
            <AssayScene
              scene={scene}
              animated={animated}
              panel={wide ? PANEL.width + PANEL.gap : 0}
              onReady={() => setReady(true)}
            />
          </div>
        ) : null}

        {/* Затемнение под текстом: точки рельефа не должны мешать читать */}
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute top-0 left-0 bg-[radial-gradient(ellipse_at_top_left,var(--color-ink)_35%,transparent_72%)] opacity-90 transition-[width,height] duration-450',
            phase === 'done' ? 'h-96 w-1/2 max-w-sm' : 'h-64 w-full md:h-112 md:w-3/5',
          )}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-linear-to-t from-ink via-ink/60 to-transparent md:h-28"
        />

        {/* Рамка приёма: пока файл над страницей, вся сцена становится местом, куда его отпустить */}
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-4 rounded-card border border-orange opacity-0 transition-opacity duration-450',
            dragging && 'opacity-100',
          )}
        />

        <div
          className={cn(
            'pointer-events-none relative',
            phase === 'idle' && draft.mode === 'manual' ? 'max-w-lg' : 'max-w-md',
          )}
          aria-live="polite"
        >
          <AnimatePresence mode="wait" initial={false}>
            {phase === 'idle' ? (
              <motion.div
                key={dragging ? 'drop' : draft.mode}
                {...fade()}
                className="flex flex-col gap-5"
              >
                <h2 className="text-h2 text-balance text-white lg:text-display-1">
                  {dragging
                    ? 'Отпустите файл над карьером'
                    : draft.mode === 'manual'
                      ? 'Опишите новость'
                      : 'Бросьте сюда новость'}
                </h2>
                <p className="max-w-sm text-body text-gray-300 max-md:sr-only lg:text-subtitle">
                  {dragging
                    ? 'Разбор начнётся сразу.'
                    : draft.mode === 'manual'
                      ? 'Обязателен только заголовок. Дата важна: чем старше новость, тем слабее она влияет на индекс.'
                      : 'Подойдёт текст, ссылка или файл. Система найдёт риски и посчитает, как новость сдвинет индекс.'}
                </p>
              </motion.div>
            ) : phase === 'processing' ? (
              <motion.div key={`step-${step}`} {...fade()} className="flex flex-col gap-5">
                <h2 className="text-h2 text-balance text-white lg:text-display-1">
                  {ASSAY_STEPS[step]}
                </h2>
                <p className="truncate text-body text-gray-300 lg:text-subtitle">
                  {submission?.label}
                </p>
              </motion.div>
            ) : event ? (
              <motion.div key="done" {...fade(animated ? 1 : 0)}>
                <ImpactHeadline event={event} animated={animated} />
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <div className="relative mt-auto w-full max-w-3xl self-center pt-6">
          <AnimatePresence mode="wait" initial={false}>
            {phase === 'idle' ? (
              <motion.div key="intake" {...fade()}>
                <NewsIntake
                  draft={draft}
                  problem={problem ?? failure}
                  onProblem={setProblem}
                  onSubmit={send}
                  onFile={sendFile}
                  onFocusChange={setFocused}
                />
              </motion.div>
            ) : phase === 'processing' ? (
              <motion.div key="progress" {...fade()}>
                <AssayProgress step={step} stepDuration={stepDuration} />
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </section>

      <AnimatePresence>
        {phase === 'done' && event ? (
          <motion.aside
            key="result"
            aria-label="Разбор новости"
            initial={{ opacity: 0, x: wide ? 48 : 0, y: wide ? 0 : 32 }}
            animate={{
              opacity: 1,
              x: 0,
              y: 0,
              transition: { duration: 0.6, delay: animated ? 0.7 : 0, ease: BRAND_MOTION.ease },
            }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
            className={cn(
              'flex flex-col border border-white/12 bg-graphite/60 backdrop-blur-xl',
              'mx-(--page-x) mb-24 rounded-card',
              'xl:absolute xl:inset-y-6 xl:right-6 xl:m-0 xl:w-112',
            )}
          >
            <AssayResult
              event={event}
              onRemove={articleId ? () => remove(articleId) : undefined}
              removal={removal}
              onReset={startOver}
              headingRef={heading}
            />
          </motion.aside>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
