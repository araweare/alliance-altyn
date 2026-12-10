'use client';

import { Html } from '@react-three/drei';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Color, MathUtils, type Group, type PerspectiveCamera, type ShaderMaterial } from 'three';

import { BRAND_COLORS } from '@/shared/config';
import { approach, POINT_FRAGMENT } from '@/shared/scene';

import { CORE_RADIUS, CORE_VERTEX, createCore, VEIN_STEP, type CoreVein } from '../lib/core';

const FOV = 26;
/** Сколько единиц сцены видно по высоте, когда керн стоит */
const VIEW_HEIGHT = 7.2;

interface CoreProps {
  veins: CoreVein[];
  /** Какое событие сейчас посередине экрана: дробный номер, меняется при прокрутке */
  depthRef: RefObject<number>;
  /** Событие, на строку которого навели */
  hoveredRef: RefObject<string | null>;
  onOpen: (id: string) => void;
  /** Лежит на боку: для телефона */
  lying: boolean;
  animated: boolean;
}

function Core({ veins, depthRef, hoveredRef, onOpen, lying, animated }: CoreProps) {
  const body = useRef<Group>(null);
  const spin = useRef<Group>(null);
  const material = useRef<ShaderMaterial>(null);
  const [pointed, setPointed] = useState(-1);
  const invalidate = useThree((state) => state.invalidate);
  const { geometry, length, top } = useMemo(() => createCore(veins, lying), [veins, lying]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  // Без анимации кадры рисуются по запросу
  useEffect(() => invalidate(), [geometry, invalidate]);
  const drilled = useRef<typeof geometry>(null);

  const args = useMemo(
    () => ({
      vertexShader: CORE_VERTEX,
      fragmentShader: POINT_FRAGMENT,
      uniforms: {
        uYellow: { value: new Color(BRAND_COLORS.yellow) },
        uOrange: { value: new Color(BRAND_COLORS.orange) },
        uSoft: { value: new Color(BRAND_COLORS.yellowSoft) },
        uRisk: { value: new Color(BRAND_COLORS.avariya) },
        uChance: { value: new Color(BRAND_COLORS.norma) },
        uPixel: { value: 1 },
        uCurrent: { value: -9 },
        uHover: { value: -9 },
        uReveal: { value: -1 },
      },
    }),
    [],
  );

  useFrame((state, frame) => {
    const uniforms = material.current?.uniforms;
    if (!uniforms || !body.current || !spin.current) return;
    const delta = Math.min(frame, 0.1);
    const camera = state.camera as PerspectiveCamera;
    const { width, height } = state.size;
    // Лежащий керн виден целиком, стоящий едет вместе с прокруткой
    const visible = lying ? Math.max(2.9, ((length + 0.6) * height) / width) : VIEW_HEIGHT;
    camera.position.set(0, 0, visible / (2 * Math.tan(MathUtils.degToRad(FOV / 2))));

    const depth = depthRef.current;
    // Открытая жила идёт посередине, но у начала и конца керн упирается в край экрана
    const edge = VIEW_HEIGHT / 2 - 0.5;
    const shift = lying
      ? length / 2 - top
      : Math.max(edge - top, Math.min(depth * VEIN_STEP, length - top - edge));
    body.current.position.y = approach(body.current.position.y, shift, 5, delta, animated);
    const turn = animated ? state.clock.elapsedTime * 0.12 : 0;
    spin.current.rotation.y = approach(
      spin.current.rotation.y,
      turn + depth * 0.16,
      4,
      delta,
      animated,
    );

    const hovered = pointed >= 0 ? pointed : veins.findIndex((v) => v.id === hoveredRef.current);
    // Фильтр меняет керн: бурим его заново
    if (drilled.current !== geometry) {
      drilled.current = geometry;
      uniforms.uReveal!.value = -top;
    }
    uniforms.uPixel!.value = state.viewport.dpr;
    uniforms.uCurrent!.value = approach(uniforms.uCurrent!.value, depth, 8, delta, animated);
    uniforms.uHover!.value = hovered < 0 ? -9 : hovered;
    uniforms.uReveal!.value = approach(uniforms.uReveal!.value, length, 1.3, delta, animated);
  });

  const indexAt = (event: ThreeEvent<PointerEvent | MouseEvent>) => {
    const y = body.current!.worldToLocal(event.point.clone()).y;
    const index = Math.round(-y / VEIN_STEP);
    return veins[index] ? index : -1;
  };
  const leave = () => {
    document.body.style.cursor = '';
    setPointed(-1);
  };
  useEffect(() => leave, []);

  return (
    <group rotation-z={lying ? Math.PI / 2 : 0.07}>
      <group ref={body}>
        <group ref={spin}>
          <points geometry={geometry} frustumCulled={false}>
            <shaderMaterial ref={material} args={[args]} />
          </points>
        </group>
        <mesh
          position-y={top - length / 2}
          onPointerMove={(event) => {
            if (event.pointerType === 'touch') return;
            const index = indexAt(event);
            document.body.style.cursor = index < 0 ? '' : 'pointer';
            setPointed(index);
          }}
          onPointerOut={leave}
          onClick={(event) => {
            const vein = veins[indexAt(event)];
            if (vein) onOpen(vein.id);
          }}
        >
          <cylinderGeometry args={[CORE_RADIUS, CORE_RADIUS, length, 24]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        {veins[pointed] ? (
          <Html
            center
            position={[0, -pointed * VEIN_STEP, CORE_RADIUS]}
            zIndexRange={[20, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <span className="block w-52 -translate-y-[calc(50%+1.5rem)] rounded-md bg-white px-3 py-2 text-center text-caption text-balance text-ink">
              {veins[pointed].title}
            </span>
          </Html>
        ) : null}
      </group>
    </group>
  );
}

/** Керн событий: глубина — время, красные жилы — риски, бирюзовые — возможности. */
export function CoreScene({ active, ...core }: CoreProps & { active: boolean }) {
  return (
    <Canvas
      dpr={[1, 2]}
      flat
      camera={{ position: [0, 0, 15], fov: FOV, near: 0.5, far: 120 }}
      gl={{ alpha: true, antialias: true }}
      frameloop={active ? 'always' : 'never'}
      style={{ touchAction: 'pan-y' }}
    >
      <Core {...core} />
    </Canvas>
  );
}
