'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import {
  AdditiveBlending,
  Color,
  MathUtils,
  Vector3,
  type Group,
  type PerspectiveCamera,
  type ShaderMaterial,
} from 'three';

import { BRAND_COLORS } from '@/shared/config';

import { BAR, createBarGeometry } from '../lib/bar';
import { createNewsBody } from '../lib/news-body';
import { CAMERA, createRelief } from '../lib/relief';
import {
  BAR_FRAGMENT,
  BAR_VERTEX,
  BODY_VERTEX,
  GLOW_FRAGMENT,
  GLOW_VERTEX,
  POINT_FRAGMENT,
  RELIEF_VERTEX,
} from '../lib/shaders';
import { createRig, moveRig, type AssayRig, type AssaySceneState } from '../model/rig';

type RigRef = RefObject<AssayRig>;
type PointerRef = RefObject<{ x: number; y: number }>;

/** Высота, на которой парит новость */
const BODY_Y = 1.6;
/** Насколько слиток правее середины свободного места: слева от него стоит оценка, px */
const RESULT_SHIFT = 88;
/** Уже этого сцена перестраивается под телефон, px */
const PHONE_WIDTH = 700;

const palette = () => ({
  uYellow: { value: new Color(BRAND_COLORS.yellow) },
  uOrange: { value: new Color(BRAND_COLORS.orange) },
  uSoft: { value: new Color(BRAND_COLORS.yellowSoft) },
});

function tintOf(impact: number | null) {
  if (!impact) return BRAND_COLORS.gray500;
  return impact < 0 ? BRAND_COLORS.avariya : BRAND_COLORS.norma;
}

function Relief({ rig, impact }: { rig: RigRef; impact: number | null }) {
  const material = useRef<ShaderMaterial>(null);
  // Пересобираем рельеф ступенями, а не на каждый пиксель изменения окна
  const width = useThree((state) => Math.max(320, Math.round(state.size.width / 160) * 160));
  const aspect = useThree((state) =>
    Math.max(0.5, Math.round((state.size.width / Math.max(state.size.height, 1)) * 5) / 5),
  );
  const { surface, points } = useMemo(() => {
    const phone = width < PHONE_WIDTH;
    // На телефоне камера дальше, и сетке нужен больший запас по бокам
    const spread = phone ? 3.4 : 1.8;
    const columns = MathUtils.clamp(Math.round((width * spread) / 3), 200, 860);
    return createRelief({ aspect, spread, columns, rows: phone ? 260 : 320 });
  }, [aspect, width]);
  useEffect(
    () => () => {
      surface.dispose();
      points.dispose();
    },
    [surface, points],
  );

  const args = useMemo(
    () => ({
      vertexShader: RELIEF_VERTEX,
      fragmentShader: POINT_FRAGMENT,
      transparent: true,
      uniforms: {
        ...palette(),
        uTime: { value: 0 },
        uPixel: { value: 1 },
        uScan: { value: 0 },
        uGlow: { value: 0 },
        uWave: { value: 0 },
        uTintRadius: { value: 0 },
        uTintAmount: { value: 0 },
        uTint: { value: new Color(BRAND_COLORS.gray500) },
        uLight: { value: new Vector3(-0.6, 0.55, 0.2).normalize() },
      },
    }),
    [],
  );

  useFrame((state) => {
    const uniforms = material.current?.uniforms;
    if (!uniforms) return;
    const t = state.clock.elapsedTime;
    const now = rig.current;
    uniforms.uTime!.value = t;
    uniforms.uPixel!.value = state.viewport.dpr;
    uniforms.uScan!.value = now.scan;
    uniforms.uGlow!.value = now.glow * (1 + Math.sin(t * 1.3) * 0.06);
    uniforms.uWave!.value = now.wave;
    uniforms.uTintRadius!.value = now.tintRadius;
    uniforms.uTintAmount!.value = now.tintAmount;
    if (impact !== null) (uniforms.uTint!.value as Color).set(tintOf(impact));
    // Солнце медленно обходит карьер, и растр переливается
    const sun = -2.2 + Math.sin(t * 0.07) * 0.75;
    (uniforms.uLight!.value as Vector3).set(Math.sin(sun), 0.62, Math.cos(sun) * -0.45).normalize();
  });

  return (
    <>
      {/* Невидимая сплошная местность: прячет точки, которые должны быть за склоном */}
      <mesh geometry={surface} renderOrder={-1} frustumCulled={false}>
        <meshBasicMaterial
          colorWrite={false}
          polygonOffset
          polygonOffsetFactor={1.5}
          polygonOffsetUnits={6}
        />
      </mesh>
      <points geometry={points} frustumCulled={false}>
        <shaderMaterial ref={material} args={[args]} />
      </points>
    </>
  );
}

/**
 * Курсор относительно сцены, −1…1. Слушаем окно, а не canvas: сцена лежит под полями и текстом,
 * и события до неё не доходят. Касания не учитываем, на телефоне пальцем прокручивают страницу.
 */
function PointerTracker({ pointer }: { pointer: PointerRef }) {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    const track = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const box = canvas.getBoundingClientRect();
      const clamp = (value: number) => MathUtils.clamp(value, -1, 1);
      pointer.current.x = clamp(((event.clientX - box.left) / box.width) * 2 - 1);
      pointer.current.y = clamp(1 - ((event.clientY - box.top) / box.height) * 2);
    };
    window.addEventListener('pointermove', track, { passive: true });
    return () => window.removeEventListener('pointermove', track);
  }, [canvas, pointer]);
  return null;
}

interface MovingProps {
  rig: RigRef;
  pointer: PointerRef;
  animated: boolean;
}

/** Новость в форме листа, цепи, воронки или слитка. */
function NewsBody({ rig, pointer, animated }: MovingProps) {
  const group = useRef<Group>(null);
  const dust = useRef<ShaderMaterial>(null);
  const bar = useRef<ShaderMaterial>(null);
  const compact = useThree((state) => state.size.width < PHONE_WIDTH);
  const geometry = useMemo(() => createNewsBody(compact ? 18000 : 34000), [compact]);
  const barGeometry = useMemo(() => createBarGeometry(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => barGeometry.dispose(), [barGeometry]);

  const dustArgs = useMemo(
    () => ({
      vertexShader: BODY_VERTEX,
      fragmentShader: POINT_FRAGMENT,
      transparent: true,
      uniforms: {
        ...palette(),
        uTime: { value: 0 },
        uPixel: { value: 1 },
        uChain: { value: 0 },
        uDrag: { value: 0 },
        uVortex: { value: 0 },
        uBar: { value: 0 },
        uSolid: { value: 0 },
        uLight: { value: new Vector3(-0.55, 0.6, 0.6).normalize() },
      },
    }),
    [],
  );
  const barArgs = useMemo(
    () => ({
      vertexShader: BAR_VERTEX,
      fragmentShader: BAR_FRAGMENT,
      uniforms: {
        ...palette(),
        uRed: { value: new Color(BRAND_COLORS.avariya) },
        uTime: { value: 0 },
        uSolid: { value: 0 },
        uHalf: { value: new Vector3(BAR.width / 2, BAR.height / 2, BAR.depth / 2) },
        uLight: { value: new Vector3(-0.5, 0.65, 0.6).normalize() },
      },
    }),
    [],
  );

  useFrame((state, delta) => {
    const now = rig.current;
    const t = state.clock.elapsedTime;
    const dustUniforms = dust.current?.uniforms;
    if (dustUniforms) {
      dustUniforms.uTime!.value = t;
      dustUniforms.uPixel!.value = state.viewport.dpr;
      dustUniforms.uChain!.value = now.chain;
      dustUniforms.uDrag!.value = now.drag;
      dustUniforms.uVortex!.value = now.vortex;
      dustUniforms.uBar!.value = now.bar;
      dustUniforms.uSolid!.value = now.solid;
    }
    const barUniforms = bar.current?.uniforms;
    if (barUniforms) {
      barUniforms.uTime!.value = t;
      barUniforms.uSolid!.value = now.solid;
    }
    if (!group.current) return;
    // Воронка крутится сама, а лист и слиток покачиваются и поворачиваются за курсором
    const still = now.vortex * (1 - now.bar);
    const sway = animated ? Math.sin(t * 0.42) * 0.2 : 0;
    const base = MathUtils.lerp(-0.32, -0.62, now.bar);
    const yaw = (base + sway + pointer.current.x * 0.3) * (1 - still);
    const pitch = (-pointer.current.y * 0.12 + now.drag * -0.5) * (1 - still);
    const damping = animated ? 3.2 : 1000;
    group.current.rotation.y = MathUtils.damp(group.current.rotation.y, yaw, damping, delta);
    group.current.rotation.x = MathUtils.damp(group.current.rotation.x, pitch, damping, delta);
    group.current.position.y =
      BODY_Y + (animated ? Math.sin(t * 0.8) * 0.05 * (1 - still) : 0) + now.drag * 0.12;
  });

  return (
    <group ref={group} position={[0, BODY_Y, 0]} rotation={[0, -0.32, 0]}>
      <points geometry={geometry} frustumCulled={false} renderOrder={2}>
        <shaderMaterial ref={dust} args={[dustArgs]} />
      </points>
      <mesh geometry={barGeometry}>
        <shaderMaterial ref={bar} args={[barArgs]} />
      </mesh>
    </group>
  );
}

/** Тёплый ореол за новостью и зарево над карьером. */
function Glow({ rig }: { rig: RigRef }) {
  const material = useRef<ShaderMaterial>(null);
  const args = useMemo(
    () => ({
      vertexShader: GLOW_VERTEX,
      fragmentShader: GLOW_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: AdditiveBlending,
      uniforms: { uAmount: { value: 0 }, uColor: { value: new Color(BRAND_COLORS.orange) } },
    }),
    [],
  );
  useFrame(() => {
    if (!material.current) return;
    const { glow, solid } = rig.current;
    material.current.uniforms.uAmount!.value = 0.05 + glow * 0.26 + solid * 0.12;
  });
  return (
    <mesh position={[0, 0.9, -1.6]} scale={[9.5, 7.4, 1]} renderOrder={-2}>
      <planeGeometry />
      <shaderMaterial ref={material} args={[args]} />
    </mesh>
  );
}

/** Камера слегка следует за курсором, а композиция сдвигается под заголовок или под панель. */
function CameraRig({ rig, pointer, animated, panel }: MovingProps & { panel: number }) {
  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera;
    const { width, height } = state.size;
    const [x, y, z] = CAMERA.position;
    // На узком экране отъезжаем, чтобы лист и слиток помещались целиком
    const back = width < PHONE_WIDTH ? 1.36 : 1;
    const damping = animated ? 2.4 : 1000;
    const px = animated ? pointer.current.x * 0.5 : 0;
    const py = animated ? pointer.current.y * 0.22 : 0;
    camera.position.x = MathUtils.damp(camera.position.x, x + px, damping, delta);
    camera.position.y = MathUtils.damp(camera.position.y, y * back + py, damping, delta);
    camera.position.z = z * back;
    camera.lookAt(...CAMERA.target);

    const { side } = rig.current;
    let dx: number;
    let dy = 0;
    if (width < PHONE_WIDTH) {
      // Телефон: до результата новость под заголовком, потом слиток справа от оценки
      dx = Math.max(side, 0) * width * -0.21;
      dy = MathUtils.lerp(-0.1, -0.02, (side + 1) / 2) * height;
    } else if (side < 0) dx = side * width * 0.17;
    else dx = side * (panel ? panel / 2 - RESULT_SHIFT : width * -0.06);
    camera.setViewOffset(width, height, dx, dy, width, height);
  });
  return null;
}

/** Переводит состояние экрана в движение сцены. */
function Director({
  rig,
  scene: { phase, linking, dragging, impact },
  animated,
}: {
  rig: RigRef;
  scene: AssaySceneState;
  animated: boolean;
}) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    const stop = moveRig(rig.current, { phase, linking, dragging, impact }, !animated);
    invalidate();
    return stop;
  }, [rig, phase, linking, dragging, impact, animated, invalidate]);
  return null;
}

function ReadySignal({ onReady }: { onReady: () => void }) {
  const frames = useRef(0);
  useFrame((state) => {
    frames.current += 1;
    if (frames.current === 2) onReady();
    // Без анимации кадры рисуются только по запросу, а нужно минимум два
    else if (frames.current < 2) state.invalidate();
  });
  return null;
}

interface AssaySceneProps {
  scene: AssaySceneState;
  animated: boolean;
  /** Ширина панели с результатом, px. 0 — панели сбоку нет (телефон и планшет) */
  panel: number;
  onReady: () => void;
}

/** Карьер из золотых точек, над ним новость. Все цвета — фирменные. */
export function AssayScene({ scene, animated, panel, onReady }: AssaySceneProps) {
  const rig = useRef<AssayRig>(createRig());
  const pointer = useRef({ x: 0, y: 0 });
  return (
    <Canvas
      dpr={[1, 2]}
      flat
      camera={{ position: [...CAMERA.position], fov: CAMERA.fov, near: 0.5, far: 60 }}
      gl={{ alpha: true, antialias: true }}
      frameloop={animated ? 'always' : 'demand'}
      style={{ touchAction: 'pan-y' }}
    >
      <Director rig={rig} scene={scene} animated={animated} />
      <PointerTracker pointer={pointer} />
      <CameraRig rig={rig} pointer={pointer} animated={animated} panel={panel} />
      <Glow rig={rig} />
      <Relief rig={rig} impact={scene.impact} />
      <NewsBody rig={rig} pointer={pointer} animated={animated} />
      <ReadySignal onReady={onReady} />
    </Canvas>
  );
}
