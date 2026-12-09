'use client';

import dynamic from 'next/dynamic';

/**
 * WebGL-сцена грузится отдельным чанком и только в браузере:
 * three.js не участвует в серверном рендере и не тормозит первую отрисовку.
 */
export const GoldIngot = dynamic(
  () => import('./GoldIngotScene').then((module) => module.GoldIngotScene),
  {
    ssr: false,
    loading: () => <div className="size-full animate-pulse rounded-card bg-graphite" />,
  },
);
