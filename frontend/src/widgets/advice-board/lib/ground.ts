import { BufferAttribute, BufferGeometry } from 'three';

const GROUND = { left: -19, right: 19, back: -11, front: 5, step: 0.11, coarseStep: 0.15 } as const;

/** Гряда за слитками; площадка, на которой они стоят, ровная. */
function heightAt(x: number, z: number) {
  const back = Math.min(1, Math.max(0, (-z - 1.8) / 6));
  const ridge =
    1.15 +
    0.6 * Math.sin(x * 0.42 + 1.1) +
    0.36 * Math.sin(x * 1.05 - z * 0.45) +
    0.2 * Math.sin(x * 2.1 + z * 0.9) +
    0.1 * Math.sin(x * 4.3 - z * 1.7);
  return back * back * (3 - 2 * back) * ridge;
}

/**
 * Облако точек: освещённость склона посчитана заранее, порог решает, видна ли точка.
 * coarse — реже, для телефона.
 */
export function createGround(coarse: boolean) {
  const step = coarse ? GROUND.coarseStep : GROUND.step;
  const position: number[] = [];
  const light: number[] = [];
  const threshold: number[] = [];
  const e = 0.05;
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  for (let z = GROUND.back; z < GROUND.front; z += step) {
    for (let x = GROUND.left; x < GROUND.right; x += step) {
      const px = x + (random() - 0.5) * step;
      const pz = z + (random() - 0.5) * step;
      const y = heightAt(px, pz);
      const nx = (heightAt(px - e, pz) - heightAt(px + e, pz)) / (2 * e);
      const nz = (heightAt(px, pz - e) - heightAt(px, pz + e)) / (2 * e);
      const length = Math.hypot(nx, 1, nz);
      // Солнце низко слева: склоны читаются, площадка остаётся тёмной
      const sun = Math.max(0, (-0.78 * nx + 0.3 + 0.4 * nz) / length);
      position.push(px, y, pz);
      light.push(0.07 + 1.15 * sun * sun + 0.3 * Math.min(1, y / 1.8));
      threshold.push(random());
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('aLight', new BufferAttribute(new Float32Array(light), 1));
  geometry.setAttribute('aThreshold', new BufferAttribute(new Float32Array(threshold), 1));
  return geometry;
}

/** Сколько слитков умеет подсветить земля */
export const MAX_SPOTS = 24;

export const GROUND_VERTEX = /* glsl */ `
attribute float aLight, aThreshold;
uniform float uTime, uPixel, uRipple, uDistance, uAppear, uLeft;
uniform vec2 uOrigin;
// x, z слитка, сила свечения, знак влияния
uniform vec4 uSpots[${MAX_SPOTS}];
uniform vec3 uYellow, uOrange, uSoft, uRisk, uChance;
varying vec3 vColor;

void main() {
  vec3 p = position;
  p.y += sin(p.x * 0.7 + uTime * 0.35) * cos(p.z * 0.6 - uTime * 0.25) * 0.04;

  // Волна от выбранного слитка
  float d = distance(p.xz, uOrigin);
  float ring = exp(-pow((d - uRipple * 4.6) * 1.5, 2.0)) * exp(-uRipple * 1.15) * step(0.0, uRipple);
  p.y += ring * 0.26;

  vec4 view = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  vec2 screen = gl_Position.xy / gl_Position.w;

  float fog = smoothstep(uDistance + 13.0, uDistance + 3.0, -view.z);
  float edges = smoothstep(1.02, 0.72, abs(screen.x)) * smoothstep(-1.0, -0.55, screen.y);
  // Слева поверх сцены текст: под ним точек нет
  edges *= smoothstep(uLeft, uLeft + 0.28, screen.x);

  // Свечение под слитком: риск или возможность
  float risk = 0.0;
  float chance = 0.0;
  for (int i = 0; i < ${MAX_SPOTS}; i++) {
    vec2 away = (p.xz - uSpots[i].xy) * vec2(1.25, 0.9);
    float glow = exp(-dot(away, away) * 1.5) * uSpots[i].z;
    if (uSpots[i].w < 0.0) risk += glow;
    else chance += glow;
  }
  float spot = min(risk + chance, 1.0);

  float light = (aLight + ring * 0.9) * fog * edges * uAppear + spot * edges;
  if (light < aThreshold + 0.02) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }

  float heat = smoothstep(0.05, 0.75, light);
  vec3 color = mix(uOrange, uYellow, heat);
  color = mix(color, uSoft, smoothstep(0.8, 1.4, light) * 0.5);
  color = mix(color, risk > chance ? uRisk * 1.25 : uChance * 1.35, smoothstep(0.04, 0.4, spot));
  vColor = color * mix(0.45, 0.95, fog);
  gl_PointSize = uPixel * 1.6;
}
`;
