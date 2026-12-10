import { useCallback, useEffect, useState, type RefObject } from 'react';

import { SLIDES } from '../config/slides';

const LAST = SLIDES.length - 1;
/** Через сколько без движения мыши прячутся кнопки и курсор, мс */
const IDLE_MS = 2000;

/** Номер слайда, полноэкранный показ и управление с клавиатуры или кликера. */
export function useSlideShow(
  stageRef: RefObject<HTMLDivElement | null>,
  frameRef: RefObject<HTMLIFrameElement | null>,
) {
  const [index, setIndex] = useState(0);
  const [showing, setShowing] = useState(false);
  const [idle, setIdle] = useState(false);

  const go = useCallback((to: number) => setIndex(Math.max(0, Math.min(LAST, to))), []);
  const next = useCallback(() => setIndex((i) => Math.min(LAST, i + 1)), []);
  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  const sendSlide = useCallback(
    (slide: number, replay = false) => {
      frameRef.current?.contentWindow?.postMessage(
        { type: 'slide', index: slide, replay },
        window.location.origin,
      );
    },
    [frameRef],
  );

  useEffect(() => sendSlide(index), [index, sendSlide]);

  const start = useCallback(() => {
    setShowing(true);
    setIdle(false);
    sendSlide(index, true);
    // Без полноэкранного режима (iPhone, запрет браузера) показ всё равно занимает всё окно
    stageRef.current?.requestFullscreen?.().catch(() => {});
  }, [index, sendSlide, stageRef]);

  const stop = useCallback(() => {
    setShowing(false);
    if (document.fullscreenElement) void document.exitFullscreen();
  }, []);

  useEffect(() => {
    // Esc в полноэкранном режиме забирает сам браузер, узнаём о выходе по событию
    const onFullscreen = () => !document.fullscreenElement && setShowing(false);
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => document.removeEventListener('fullscreenchange', onFullscreen);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, [role="dialog"]')) return;
      const action =
        { ArrowRight: next, ArrowLeft: prev }[event.key] ??
        (showing
          ? {
              ArrowDown: next,
              PageDown: next,
              ' ': next,
              Enter: next,
              ArrowUp: prev,
              PageUp: prev,
              Backspace: prev,
              Home: () => go(0),
              End: () => go(LAST),
              Escape: stop,
            }[event.key]
          : undefined);
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showing, next, prev, go, stop]);

  useEffect(() => {
    if (!showing) return;
    let timer = setTimeout(() => setIdle(true), IDLE_MS);
    const wake = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), IDLE_MS);
    };
    window.addEventListener('pointermove', wake);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', wake);
      document.body.style.overflow = overflow;
    };
  }, [showing]);

  return {
    index,
    showing,
    idle: showing && idle,
    isFirst: index === 0,
    isLast: index === LAST,
    go,
    next,
    prev,
    start,
    stop,
    onFrameLoad: () => sendSlide(index),
  };
}
