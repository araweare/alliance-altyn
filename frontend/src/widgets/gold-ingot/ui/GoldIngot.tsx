'use client';

import dynamic from 'next/dynamic';
import { useSyncExternalStore } from 'react';

const GoldIngotScene = dynamic(
  () => import('./GoldIngotScene').then((module) => module.GoldIngotScene),
  { ssr: false, loading: () => <IngotPlaceholder /> },
);

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

const subscribe = () => () => {};

/**
 * Золотой слиток. WebGL-сцена грузится отдельным чанком и только в браузере;
 * без WebGL показываем плоскую версию, чтобы место не пустовало.
 */
export function GoldIngot() {
  const webgl = useSyncExternalStore(subscribe, hasWebGL, () => true);
  return webgl ? <GoldIngotScene /> : <IngotPlaceholder />;
}

function IngotPlaceholder() {
  return (
    <div className="flex size-full items-center justify-center">
      <div className="flex h-24 w-56 items-center justify-center rounded-md bg-yellow text-h3 font-semibold tracking-[0.2em] text-yellow-press shadow-[inset_0_-10px_0_var(--color-yellow-press)]">
        GOLD
      </div>
    </div>
  );
}
