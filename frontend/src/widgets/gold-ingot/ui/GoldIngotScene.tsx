'use client';

import { ContactShadows, Environment, Lightformer, PresentationControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Color, MeshPhysicalMaterial, type Group } from 'three';

import { BRAND_COLORS } from '@/shared/config';

import { createIngotGeometry, INGOT } from '../lib/ingot-geometry';
import { createStampTextures, paintStampTextures } from '../lib/stamp-texture';

/**
 * Полированное золото: металл без прозрачности, цвет — фирменный жёлтый,
 * осветлённый к фирменному светло-жёлтому (чистый #FCB018 в металле уходит в оранжевый).
 */
function useIngotMaterials() {
  const stamp = useMemo(() => createStampTextures(), []);

  const materials = useMemo(() => {
    const gold = new Color(BRAND_COLORS.yellow).lerp(new Color(BRAND_COLORS.yellowSoft), 0.4);
    const base = { color: gold, metalness: 1, roughness: 0.16, envMapIntensity: 1.5 };
    const side = new MeshPhysicalMaterial({ ...base, clearcoat: 0.25, clearcoatRoughness: 0.25 });
    const top = new MeshPhysicalMaterial({
      ...base,
      roughness: 0.2,
      map: stamp.color,
      bumpMap: stamp.bump,
      bumpScale: 2.2,
      clearcoat: 0.25,
      clearcoatRoughness: 0.25,
    });
    // Порядок граней BoxGeometry: +x, −x, +y (верх), −y, +z, −z
    return [side, side, top, side, side, side];
  }, [stamp]);

  useEffect(() => {
    let cancelled = false;
    const paint = () => !cancelled && paintStampTextures(stamp);
    paint();
    document.fonts.ready.then(paint);
    return () => {
      cancelled = true;
      materials.forEach((m) => m.dispose());
      stamp.bump.dispose();
      stamp.color.dispose();
    };
  }, [stamp, materials]);

  return materials;
}

function Ingot({ animate }: { animate: boolean }) {
  const ref = useRef<Group>(null);
  const geometry = useMemo(() => createIngotGeometry(), []);
  const materials = useIngotMaterials();

  useEffect(() => () => geometry.dispose(), [geometry]);

  // Медленно покачивается, чтобы клеймо всегда оставалось читаемым
  useFrame((state) => {
    if (!ref.current || !animate) return;
    const t = state.clock.getElapsedTime();
    ref.current.rotation.y = -0.55 + Math.sin(t * 0.35) * 0.32;
    ref.current.position.y = Math.sin(t * 0.6) * 0.03;
  });

  return (
    <group ref={ref} rotation={[0, -0.55, 0]}>
      <mesh geometry={geometry} material={materials} castShadow />
    </group>
  );
}

/** Студийный свет из плоских источников: блики на металле без HDR из сети. */
function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer
        form="rect"
        intensity={3}
        position={[0, 5, 1]}
        scale={[8, 2, 1]}
        rotation-x={Math.PI / 2}
      />
      <Lightformer
        form="rect"
        intensity={2}
        position={[-5, 1, 2]}
        scale={[2, 6, 1]}
        rotation-y={Math.PI / 2}
      />
      <Lightformer
        form="rect"
        intensity={1.5}
        position={[5, 1, -1]}
        scale={[2, 6, 1]}
        rotation-y={-Math.PI / 2}
      />
      <Lightformer
        form="rect"
        intensity={1.2}
        color={BRAND_COLORS.yellow}
        position={[0, 1, -6]}
        scale={[10, 3, 1]}
      />
      {/* Верх слитка отражает то, что сзади и сверху: большой тёплый софтбокс, чтобы клеймо читалось на тёмном фоне */}
      <Lightformer
        form="rect"
        intensity={2.4}
        color={BRAND_COLORS.yellowSoft}
        position={[0, 4.5, -5]}
        scale={[12, 5, 1]}
      />
      {/* Передняя грань отражает пространство перед слитком и ниже */}
      <Lightformer form="rect" intensity={1.1} position={[0, -2.5, 6]} scale={[10, 3, 1]} />
      <Lightformer form="ring" intensity={2} position={[2, 3, 4]} scale={1.5} />
    </Environment>
  );
}

/** Сообщает наружу, что сцена нарисовала первые кадры: можно убирать постер. */
function ReadySignal({ onReady }: { onReady?: () => void }) {
  const frames = useRef(0);
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    frames.current += 1;
    // Первый кадр бывает без отражений: окружение дорисовывается во втором
    if (frames.current >= 3) {
      done.current = true;
      onReady?.();
    }
  });
  return null;
}

/** Камера отъезжает на узком блоке, чтобы слиток целиком помещался по ширине. */
function FitCamera() {
  const camera = useThree((state) => state.camera);
  const aspect = useThree((state) => state.size.width / Math.max(state.size.height, 1));
  useEffect(() => {
    const distance = aspect < 1.5 ? 4.4 * (1.5 / Math.max(aspect, 0.6)) : 4.4;
    const direction = { y: 0.43, z: 0.9 };
    camera.position.set(0, direction.y * distance, direction.z * distance);
    camera.lookAt(0, -0.1, 0);
    camera.updateProjectionMatrix();
  }, [camera, aspect]);
  return null;
}

interface GoldIngotSceneProps {
  /** Вызывается, когда нарисованы первые кадры */
  onReady?: () => void;
  /** Можно ли крутить слиток мышью. На телефоне выключаем: палец должен прокручивать страницу */
  interactive?: boolean;
}

/**
 * Сцена слитка. Если меняете свет, камеру или материал, пересоберите постер
 * `ui/ingot-poster.webp`: это кадр этой сцены, его видно до загрузки WebGL.
 */
export function GoldIngotScene({ onReady, interactive = true }: GoldIngotSceneProps) {
  const animate = useMemo(
    () =>
      typeof window === 'undefined' ||
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 2.1, 4.4], fov: 32 }}
      gl={{ alpha: true, antialias: true }}
      frameloop={animate ? 'always' : 'demand'}
      style={{ touchAction: interactive ? 'none' : 'pan-y' }}
    >
      <FitCamera />
      <ReadySignal onReady={onReady} />
      <PresentationControls
        enabled={interactive}
        global
        snap
        polar={[-0.25, 0.35]}
        azimuth={[-0.9, 0.9]}
        speed={1.2}
      >
        <Ingot animate={animate} />
      </PresentationControls>
      <ContactShadows
        position={[0, -INGOT.height / 2 - 0.02, 0]}
        opacity={0.7}
        scale={7}
        blur={2.6}
        far={2}
        color={BRAND_COLORS.black}
      />
      <Studio />
    </Canvas>
  );
}
