'use client';

import { useCallback, useSyncExternalStore } from 'react';

/** Подходит ли экран под медиазапрос. При пререндере всегда false. */
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

let webgl: boolean | undefined;
const noSubscribe = () => () => {};

/** Умеет ли браузер рисовать 3D. При пререндере false, поэтому запасной вид нужен всегда. */
export function useWebGL() {
  return useSyncExternalStore(
    noSubscribe,
    () => (webgl ??= hasWebGL()),
    () => false,
  );
}
