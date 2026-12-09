'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useState } from 'react';

import { cn, useMediaQuery, useWebGL } from '@/shared/lib';

import poster from './ingot-poster.webp';

const GoldIngotScene = dynamic(
  () => import('./GoldIngotScene').then((module) => module.GoldIngotScene),
  { ssr: false },
);

/**
 * Золотой слиток. Сразу показываем постер — заранее снятый кадр этой же сцены,
 * а 3D подгружается отдельным чанком и плавно проявляется поверх, когда нарисует первые кадры.
 * Без WebGL остаётся постер. На телефоне слиток не крутится пальцем, чтобы не мешать прокрутке.
 */
export function GoldIngot({ className }: { className?: string }) {
  const webgl = useWebGL();
  const touch = useMediaQuery('(pointer: coarse)');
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
