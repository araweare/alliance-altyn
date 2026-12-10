'use client';

import { Html } from '@react-three/drei';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Color, Vector3, type BufferGeometry, type Group, type ShaderMaterial } from 'three';

import { BRAND_COLORS } from '@/shared/config';
import {
  approach,
  BAR,
  BAR_FRAGMENT,
  BAR_VERTEX,
  CAMERA_FOV,
  CameraRig,
  createBarGeometry,
  createSpots,
  goldPalette,
  Relief,
  type Ripple,
  type SpotsHandle,
} from '@/shared/scene';

import { placeBars, type AdviceBar, type BarPlace } from '../lib/place-bars';

/** Сколько единиц сцены должно помещаться по высоте, чтобы влез самый высокий слиток */
const MIN_HEIGHT = 4.4;
/** Секунд между появлением соседних слитков */
const STAGGER = 0.07;

interface BarProps {
  bar: AdviceBar;
  place: BarPlace | undefined;
  index: number;
  geometry: BufferGeometry;
  selected: boolean;
  animated: boolean;
  spotsRef: SpotsHandle;
  onSelect: (id: string) => void;
}

/**
 * Один совет. Золотом светится только открытый, остальные — тёмное стекло и не отвлекают.
 * Сделанный перелетает в штабель и ложится, скрытый фильтром тает.
 */
function Bar({ bar, place, index, geometry, selected, animated, spotsRef, onSelect }: BarProps) {
  const group = useRef<Group>(null);
  const material = useRef<ShaderMaterial>(null);
  const [hovered, setHovered] = useState(false);
  const motion = useRef({
    placed: false,
    age: 0,
    solid: 0,
    cool: 1,
    flying: false,
    lying: false,
  });

  const args = useMemo(
    () => ({
      vertexShader: BAR_VERTEX,
      fragmentShader: BAR_FRAGMENT,
      uniforms: {
        ...goldPalette(),
        uRed: { value: new Color(BRAND_COLORS.avariya) },
        uTime: { value: 0 },
        uSolid: { value: 0 },
        uCool: { value: 1 },
        uHalf: { value: new Vector3(BAR.width / 2, BAR.height / 2, BAR.depth / 2) },
        uLight: { value: new Vector3(-0.5, 0.65, 0.6).normalize() },
      },
    }),
    [],
  );

  useFrame((_, frame) => {
    const node = group.current;
    const uniforms = material.current?.uniforms;
    if (!node || !uniforms) return;
    const delta = Math.min(frame, 0.1);
    const now = motion.current;
    now.age += delta;

    if (place) {
      if (!now.placed) {
        // Первый раз слиток проявляется сразу на своём месте
        node.position.set(place.x, place.y, place.z);
        node.rotation.x = place.lying ? -Math.PI / 2 : 0;
        node.scale.set(place.scale, place.scale * place.height, place.scale);
        now.placed = true;
        now.lying = place.lying;
      }
      if (now.lying !== place.lying) {
        now.lying = place.lying;
        now.flying = true;
      }
      const rest = Math.abs(place.x - node.position.x);
      if (rest < 0.04) now.flying = false;
      const lift = now.flying && animated ? Math.min(rest * 0.5, 1.5) : 0;
      const raise = selected && !place.lying ? 0.12 : 0;
      const to = (from: number, value: number, lambda: number) =>
        approach(from, value, lambda, delta, animated);
      node.position.x = to(node.position.x, place.x, 3);
      node.position.y = to(node.position.y, place.y + raise + lift, 5);
      node.scale.x = to(node.scale.x, place.scale, 4);
      node.scale.y = to(node.scale.y, place.scale * place.height, 4);
      node.scale.z = node.scale.x;
      node.rotation.x = to(node.rotation.x, place.lying ? -Math.PI / 2 : 0, 4);
      const sway = animated && selected ? Math.sin(now.age * 0.9) * 0.16 : 0;
      node.rotation.y = to(node.rotation.y, place.lying ? 0 : -0.42 + sway, 4);
    }

    const visible = place && (now.age > index * STAGGER || !animated) ? 1 : 0;
    now.solid = approach(now.solid, visible, visible ? 2.4 : 6, delta, animated);
    const cool = selected ? 0 : hovered ? 0.45 : place?.lying ? 0.8 : 1;
    now.cool = approach(now.cool, cool, 4, delta, animated);

    node.visible = now.solid > 0.02;
    uniforms.uSolid!.value = now.solid;
    uniforms.uCool!.value = now.cool;
    uniforms.uTime!.value = animated ? now.age + index * 3 : index * 3;

    const glow = selected && !place?.lying ? 0.7 : 0;
    const spot = spotsRef.current[index];
    if (spot) {
      spot.x = node.position.x;
      spot.y = node.position.z;
      spot.z = approach(spot.z, glow * visible, 4, delta, animated);
      spot.w = bar.influence < 0 ? -1 : 1;
    }
  });

  const enter = (event: ThreeEvent<PointerEvent>) => {
    if (!place || event.pointerType === 'touch') return;
    event.stopPropagation();
    document.body.style.cursor = 'pointer';
    setHovered(true);
  };
  const leave = () => {
    document.body.style.cursor = '';
    setHovered(false);
  };
  useEffect(() => leave, []);

  return (
    <group ref={group}>
      <mesh
        geometry={geometry}
        onClick={(event) => {
          if (!place) return;
          event.stopPropagation();
          onSelect(bar.id);
        }}
        onPointerOver={enter}
        onPointerOut={leave}
      >
        <shaderMaterial ref={material} args={[args]} />
      </mesh>
      {hovered && place ? (
        <Html
          center
          position={[0, place.lying ? 0 : BAR.height / 2, place.lying ? BAR.depth : 0]}
          zIndexRange={[20, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <span className="block w-52 -translate-y-8 rounded-md bg-white px-3 py-2 text-center text-caption text-balance text-ink">
            {bar.title}
          </span>
        </Html>
      ) : null}
    </group>
  );
}

interface AdviceSceneProps {
  bars: AdviceBar[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  /** Ширина текста слева поверх сцены, px */
  inset: number;
  animated: boolean;
  /** Сцена на экране. За его пределами кадры не рисуем */
  active: boolean;
}

/** Советы как слитки на рельефе из точек: высота — сила влияния, золотом светится открытый. */
export function AdviceScene({
  bars,
  selectedId,
  onSelect,
  inset,
  animated,
  active,
}: AdviceSceneProps) {
  const spotsRef = useRef(createSpots());
  const rippleRef = useRef<Ripple>({ x: 0, z: 0, time: -1 });
  const distanceRef = useRef(12);
  const { places, width } = useMemo(() => placeBars(bars), [bars]);

  return (
    <Canvas
      dpr={[1, 2]}
      flat
      camera={{ position: [0, 3, 12], fov: CAMERA_FOV, near: 0.5, far: 80 }}
      gl={{ alpha: true, antialias: true }}
      frameloop={!active ? 'never' : animated ? 'always' : 'demand'}
      style={{ touchAction: 'pan-y' }}
    >
      <CameraRig
        width={width}
        minHeight={MIN_HEIGHT}
        inset={inset}
        distanceRef={distanceRef}
        animated={animated}
      />
      <Relief
        spotsRef={spotsRef}
        rippleRef={rippleRef}
        distanceRef={distanceRef}
        inset={inset}
        animated={animated}
      />
      <Bars
        bars={bars}
        places={places}
        selectedId={selectedId}
        onSelect={onSelect}
        spotsRef={spotsRef}
        rippleRef={rippleRef}
        animated={animated}
      />
    </Canvas>
  );
}

function Bars({
  bars,
  places,
  selectedId,
  onSelect,
  spotsRef,
  rippleRef,
  animated,
}: {
  bars: AdviceBar[];
  places: Map<string, BarPlace>;
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  spotsRef: SpotsHandle;
  rippleRef: RefObject<Ripple>;
  animated: boolean;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const geometry = useMemo(() => createBarGeometry(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  // Без анимации кадры рисуются по запросу
  useEffect(() => invalidate(), [invalidate, places, selectedId]);

  const origin = selectedId ? places.get(selectedId)?.x : undefined;
  const latestOrigin = useRef(origin);
  useEffect(() => {
    latestOrigin.current = origin;
  });
  useEffect(() => {
    if (latestOrigin.current === undefined) return;
    rippleRef.current = { x: latestOrigin.current, z: 0, time: 0 };
  }, [selectedId, rippleRef]);

  return bars.map((bar, i) => (
    <Bar
      key={bar.id}
      bar={bar}
      place={places.get(bar.id)}
      index={i}
      geometry={geometry}
      selected={bar.id === selectedId}
      animated={animated}
      spotsRef={spotsRef}
      onSelect={onSelect}
    />
  ));
}
