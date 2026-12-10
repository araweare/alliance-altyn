'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import {
  Color,
  MathUtils,
  Vector2,
  Vector4,
  type PerspectiveCamera,
  type ShaderMaterial,
} from 'three';

import { BRAND_COLORS } from '@/shared/config';

import { POINT_FRAGMENT } from './bar-shaders';
import { createRelief, MAX_SPOTS, RELIEF_VERTEX } from './relief';

export const CAMERA_FOV = 26;
const CAMERA = { targetY: 1.2, pitch: 0.2 } as const;

/** Пятна света на рельефе: x, z слитка, сила свечения, знак влияния */
export const createSpots = () => Array.from({ length: MAX_SPOTS }, () => new Vector4());

export type SpotsHandle = RefObject<Vector4[]>;
export interface Ripple {
  x: number;
  z: number;
  /** Секунд с начала волны; до нуля волны ещё нет */
  time: number;
}

/** Цвета золотого слитка */
export const goldPalette = () => ({
  uYellow: { value: new Color(BRAND_COLORS.yellow) },
  uOrange: { value: new Color(BRAND_COLORS.orange) },
  uSoft: { value: new Color(BRAND_COLORS.yellowSoft) },
});

/** Плавно, без пружин: скорость задаёт lambda; без анимации сразу в конечное положение. */
export const approach = (
  from: number,
  to: number,
  lambda: number,
  delta: number,
  animated: boolean,
) => (animated ? MathUtils.damp(from, to, lambda, delta) : to);

/** Рельеф из точек: волна от выбранного слитка и свечение под ним. */
export function Relief({
  spotsRef,
  rippleRef,
  distanceRef,
  inset,
  animated,
}: {
  spotsRef: SpotsHandle;
  rippleRef: RefObject<Ripple>;
  distanceRef: RefObject<number>;
  inset: number;
  animated: boolean;
}) {
  const material = useRef<ShaderMaterial>(null);
  const coarse = !inset;
  const geometry = useMemo(() => createRelief(coarse), [coarse]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const args = useMemo(
    () => ({
      vertexShader: RELIEF_VERTEX,
      fragmentShader: POINT_FRAGMENT,
      uniforms: {
        ...goldPalette(),
        uRisk: { value: new Color(BRAND_COLORS.avariya) },
        uChance: { value: new Color(BRAND_COLORS.norma) },
        uTime: { value: 0 },
        uPixel: { value: 1 },
        uAppear: { value: 0 },
        uDistance: { value: 12 },
        uLeft: { value: -2 },
        uRipple: { value: -1 },
        uOrigin: { value: new Vector2() },
        uSpots: { value: createSpots() },
      },
    }),
    [],
  );

  useFrame((state, frame) => {
    const uniforms = material.current?.uniforms;
    if (!uniforms) return;
    const delta = Math.min(frame, 0.1);
    if (animated) {
      uniforms.uTime!.value += delta;
      rippleRef.current.time += delta;
    }
    uniforms.uAppear!.value = approach(uniforms.uAppear!.value, 0.6, 1.5, delta, animated);
    uniforms.uPixel!.value = state.viewport.dpr;
    uniforms.uDistance!.value = distanceRef.current;
    uniforms.uLeft!.value = inset ? (2 * inset) / state.size.width - 1 : -2;
    uniforms.uRipple!.value = animated ? rippleRef.current.time : -1;
    (uniforms.uOrigin!.value as Vector2).set(rippleRef.current.x, rippleRef.current.z);
    (uniforms.uSpots!.value as Vector4[]).forEach((spot, i) => spot.copy(spotsRef.current[i]!));
  });

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial ref={material} args={[args]} />
    </points>
  );
}

/** Камера держит в кадре весь ряд и оставляет слева место под текст. */
export function CameraRig({
  width,
  minHeight,
  inset,
  distanceRef,
  animated,
}: {
  width: number;
  /** Сколько единиц сцены должно помещаться по высоте */
  minHeight: number;
  inset: number;
  distanceRef: RefObject<number>;
  animated: boolean;
}) {
  const ready = useRef(false);
  useFrame((state, frame) => {
    const camera = state.camera as PerspectiveCamera;
    const { width: w, height: h } = state.size;
    const free = Math.max(0.2, 1 - inset / w);
    const visible = Math.max(minHeight, (width + 0.9) / ((w / h) * free));
    const target = visible / (2 * Math.tan(MathUtils.degToRad(CAMERA_FOV / 2)));
    distanceRef.current = approach(
      distanceRef.current,
      target,
      3,
      Math.min(frame, 0.1),
      animated && ready.current,
    );
    ready.current = true;

    // Лёгкий сдвиг за курсором даёт объём
    const x = animated ? state.pointer.x * 0.5 : 0;
    camera.position.x = approach(camera.position.x, x, 2, Math.min(frame, 0.1), animated);
    camera.position.y = CAMERA.targetY + Math.sin(CAMERA.pitch) * distanceRef.current;
    camera.position.z = Math.cos(CAMERA.pitch) * distanceRef.current;
    camera.lookAt(0, CAMERA.targetY, 0);
    camera.setViewOffset(w, h, -inset / 2, 0, w, h);
  });
  return null;
}
