'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useState, useSyncExternalStore } from 'react';

import { cn } from '@/shared/lib';

import poster from './ingot-poster.webp';

const GoldIngotScene = dynamic(
  () => import('./GoldIngotScene').then((module) => module.GoldIngotScene),
  { ssr: false },
);

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

const noSubscribe = () => () => {};

const TOUCH_QUERY = '(pointer: coarse)';
function subscribeTouch(onChange: () => void) {
  const query = window.matchMedia(TOUCH_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/**
 * Золотой слиток. Сразу показываем постер — заранее снятый кадр этой же сцены,
 * а 3D подгружается отдельным чанком и плавно проявляется поверх, когда нарисует первые кадры.
 * Без WebGL остаётся постер. На телефоне слиток не крутится пальцем, чтобы не мешать прокрутке.
 */
export function GoldIngot({ className }: { className?: string }) {
  const webgl = useSyncExternalStore(noSubscribe, hasWebGL, () => false);
  const touch = useSyncExternalStore(
    subscribeTouch,
    () => window.matchMedia(TOUCH_QUERY).matches,
    () => false,
  );
  const [ready, setReady] = useState(false);

  return (
    <div className={cn('relative size-full', className)} aria-hidden>
      <Image
        src={poster}
        alt=""
        fill
        sizes="(min-width: 1280px) 40vw, 100vw"
        loading="eager"
        fetchPriority="high"
        className={cn(
          'pointer-events-none object-contain transition-opacity duration-450 ease-standard select-none',
          ready && 'opacity-0',
        )}
      />
      {webgl ? (
        <div
          className={cn(
            'absolute inset-0 opacity-0 transition-opacity duration-450 ease-standard',
            ready && 'opacity-100',
          )}
        >
          <GoldIngotScene onReady={() => setReady(true)} interactive={!touch} />
        </div>
      ) : null}
    </div>
  );
}
