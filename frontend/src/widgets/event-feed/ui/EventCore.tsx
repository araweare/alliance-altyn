'use client';

import { useInView, useReducedMotion } from 'motion/react';
import dynamic from 'next/dynamic';
import { useRef, type RefObject } from 'react';

import { useWebGL } from '@/shared/lib';

import type { CoreVein } from '../lib/core';

const CoreScene = dynamic(() => import('./CoreScene').then((module) => module.CoreScene), {
  ssr: false,
});

interface EventCoreProps {
  veins: CoreVein[];
  depthRef: RefObject<number>;
  hoveredRef: RefObject<string | null>;
  onOpen: (id: string) => void;
  lying: boolean;
}

/** Керн рядом с журналом. Украшение к списку: без WebGL всё то же есть в тексте. */
export function EventCore(props: EventCoreProps) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useInView(ref);
  const reduced = useReducedMotion();
  const webgl = useWebGL();
  return (
    <div ref={ref} aria-hidden className="size-full">
      {webgl ? <CoreScene {...props} animated={!reduced} active={active} /> : null}
    </div>
  );
}
