import { animate, type AnimationPlaybackControls } from 'motion/react';

import { BRAND_MOTION } from '@/shared/config';

export type AssayPhase = 'idle' | 'processing' | 'done';

/** Что сейчас происходит на экране: по этому сцена решает, куда двигаться. */
export interface AssaySceneState {
  phase: AssayPhase;
  /** Человек вводит ссылку: вместо листа собираем звено цепи */
  linking: boolean;
  /** Над страницей держат файл */
  dragging: boolean;
  /** Влияние новости −5…+5, когда результат готов */
  impact: number | null;
}

/**
 * Положение всех «ручек» сцены. Значения плавно меняет motion, шейдеры читают их каждый кадр.
 * React про эти изменения не знает, поэтому ничего не перерисовывается.
 */
export interface AssayRig {
  /** 0 — лист, 1 — звено цепи */
  chain: number;
  drag: number;
  /** 1 — частицы уходят воронкой в карьер */
  vortex: number;
  /** 1 — частицы собрались в слиток */
  bar: number;
  /** 1 — слиток застыл, вместо частиц сплошное тело */
  solid: number;
  /** Изолинии и кольца на рельефе */
  scan: number;
  /** Свет из карьера */
  glow: number;
  /** Радиус волны, которая расходится от готового слитка */
  wave: number;
  tintRadius: number;
  tintAmount: number;
  /** −1 — объект справа от заголовка, 0 — по центру, 1 — слева от панели с результатом */
  side: number;
}

export function createRig(): AssayRig {
  return {
    chain: 0,
    drag: 0,
    vortex: 0,
    bar: 0,
    solid: 0,
    scan: 0,
    glow: 0.35,
    wave: 0,
    tintRadius: 0,
    tintAmount: 0,
    side: -1,
  };
}

type Move = [target: Partial<AssayRig>, duration: number, delay?: number];

function movesFor(state: AssaySceneState): Move[] {
  if (state.phase === 'processing') {
    return [
      [{ vortex: 1 }, 2.1],
      [{ scan: 1, glow: 1.15 }, 1.6, 0.4],
      [{ drag: 0 }, 0.4],
      [{ side: -0.6 }, 1.4],
      [{ bar: 0, solid: 0, tintAmount: 0, wave: 0 }, 0.3],
    ];
  }
  if (state.phase === 'done') {
    // Чем сильнее влияние, тем шире пятно на местности
    const reach = 1.4 + Math.abs(state.impact ?? 0) * 0.95;
    return [
      [{ side: 1 }, 1.3],
      [{ bar: 1 }, 1.7],
      [{ scan: 0 }, 1],
      [{ glow: 0.75 }, 1.4],
      [{ solid: 1 }, 1.5, 1.2],
      [{ wave: 15 }, 2.8, 1.5],
      [{ tintRadius: reach, tintAmount: 0.92 }, 2, 1.5],
    ];
  }
  return [
    [{ side: -1 }, 1.2],
    [{ solid: 0 }, 0.5],
    [{ bar: 0, vortex: 0 }, 1.5, 0.2],
    [{ scan: state.dragging ? 0.6 : 0 }, 0.8],
    [{ glow: state.dragging ? 1.1 : 0.35, drag: state.dragging ? 1 : 0 }, 0.5],
    [{ chain: state.linking && !state.dragging ? 1 : 0 }, 1.3],
    [{ tintAmount: 0 }, 0.8],
  ];
}

/** Запускает переход к новому состоянию и возвращает остановку. */
export function moveRig(rig: AssayRig, state: AssaySceneState, instant: boolean) {
  const moves = movesFor(state);
  if (state.phase !== 'done') rig.wave = 0;
  if (state.phase === 'done') rig.tintRadius = 0;

  if (instant) {
    for (const [target] of moves) Object.assign(rig, target);
    return () => {};
  }
  const controls: AnimationPlaybackControls[] = moves.map(([target, duration, delay = 0]) =>
    animate(rig, target, { duration, delay, ease: BRAND_MOTION.ease }),
  );
  return () => controls.forEach((control) => control.stop());
}
