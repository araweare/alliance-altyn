'use client';

import { Environment, Lightformer, MeshTransmissionMaterial, RoundedBox } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Color, type Group } from 'three';

import { BRAND_COLORS } from '@/shared/config';

/**
 * Стеклянный золотой слиток в стиле раздела «3D-графика» брендбука (стр. 21–23):
 * тёплая золотая гамма, плавные формы, мягкое свечение. Движение медленное, без пружин.
 */
function Ingot() {
  const ref = useRef<Group>(null);
  // Оранжевый фон преломления + оранжевое затухание дают почти красный цвет (путается с «Аварией»),
  // поэтому внутри жёлтый, а оранжевый только в глубине стекла.
  const refractionBackground = useMemo(() => new Color(BRAND_COLORS.yellow), []);

  useFrame((state, delta) => {
    if (!ref.current) return;
    ref.current.rotation.y += delta * 0.2;
    ref.current.position.y = Math.sin(state.clock.elapsedTime * 0.5) * 0.04;
  });

  return (
    <group ref={ref} rotation={[0.35, 0.6, -0.1]}>
      <RoundedBox args={[2.2, 0.9, 1.1]} radius={0.2} smoothness={6}>
        <MeshTransmissionMaterial
          color={BRAND_COLORS.yellowSoft}
          background={refractionBackground}
          transmission={1}
          thickness={1.2}
          roughness={0.18}
          ior={1.4}
          chromaticAberration={0.03}
          anisotropy={0.2}
          attenuationColor={BRAND_COLORS.orange}
          attenuationDistance={2.2}
          samples={6}
          resolution={512}
          backside
        />
      </RoundedBox>
    </group>
  );
}

export function GoldIngotScene() {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 0.4, 4.2], fov: 40 }}
      gl={{ antialias: true, alpha: true }}
    >
      <ambientLight intensity={0.4} />
      <directionalLight position={[3, 4, 2]} intensity={1.2} color={BRAND_COLORS.yellowSoft} />
      <Ingot />
      {/* Свет собран из лайтформеров: без загрузки HDR из сети, работает офлайн */}
      <Environment resolution={256}>
        <Lightformer
          form="rect"
          intensity={3}
          color={BRAND_COLORS.yellow}
          position={[0, 3, 2]}
          scale={[6, 1, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2}
          color={BRAND_COLORS.orange}
          position={[-4, 0, 1]}
          rotation-y={Math.PI / 2}
          scale={[4, 2, 1]}
        />
        <Lightformer
          form="ring"
          intensity={2}
          color={BRAND_COLORS.white}
          position={[3, 1, -2]}
          scale={2}
        />
      </Environment>
    </Canvas>
  );
}
