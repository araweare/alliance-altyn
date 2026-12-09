import { BufferAttribute, BufferGeometry } from 'three';

import { fbm, ridged } from './noise';

/** Камера сцены. Сетка рельефа строится под неё, поэтому положение задаём в одном месте. */
export const CAMERA = { fov: 34, position: [0, 3.5, 9.4], target: [0, 0.2, 0] } as const;

const PIT = { radius: 3.5, floor: 0.55, depth: 1.95, steps: 6 } as const;

function smoothstep(from: number, to: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** Уступы карьера: ровные площадки и короткие крутые откосы между ними. */
function terrace(value: number, steps: number) {
  const scaled = value * steps;
  const base = Math.floor(scaled);
  return (base + smoothstep(0.62, 1, scaled - base)) / steps;
}

/** Высота местности: карьер в центре, за ним горы с уступами. */
function heightAt(x: number, z: number) {
  const angle = Math.atan2(z, x);
  const wobble = fbm(Math.cos(angle) * 1.3 + 4, Math.sin(angle) * 1.3 + 4, 3) - 0.5;
  const r = Math.hypot(x, z) * (1 + wobble * 0.36);

  const wall = Math.min(1, Math.max(0, (r - PIT.floor) / (PIT.radius - PIT.floor)));
  const pit = (terrace(wall, PIT.steps) - 1) * PIT.depth;

  const outside = smoothstep(PIT.radius * 0.96, PIT.radius + 2.6, r);
  // Гряда стоит за карьером и обрывается вниз: так у гор на фоне неба виден силуэт
  const range = smoothstep(0.5, -5.2, z) * (1 - smoothstep(-6.8, -10.5, z));
  const peaks = ridged(x * 0.21 + 3.1, z * 0.21 + 1.7, 5);
  const raised =
    outside * (0.14 + range * 3.3) * peaks * (0.72 + 0.28 * smoothstep(0, 7, Math.abs(x)));
  // Горы наполовину «нарезаны» уступами, как борта карьера на фото в брендбуке
  const cut = terrace(Math.min(raised / 3.6, 0.999), 15) * 3.6;
  const beyond = smoothstep(-8, -13, z) * 2.4;
  const grain = (fbm(x * 2.4, z * 2.4, 3) - 0.5) * (0.05 + outside * 0.12);
  return pit + raised * 0.35 + cut * 0.65 + grain - beyond;
}

interface ReliefOptions {
  aspect: number;
  /** Во сколько раз местность шире кадра: сцена сдвигается вбок, и край не должен показаться */
  spread: number;
  columns: number;
  rows: number;
}

/**
 * Рельеф из точек. Сетка расходится веером от камеры: соседние точки оказываются на экране
 * на одном расстоянии и вблизи, и вдали, и получается ровный растр, как в дизеринге брендбука.
 * `surface` — та же местность сплошной сеткой: её не видно, она прячет точки за склонами.
 */
export function createRelief({ aspect, spread, columns, rows }: ReliefOptions) {
  const [, , cameraZ] = CAMERA.position;
  const near = 3.4;
  const far = 20;
  const slope = Math.tan((CAMERA.fov / 2) * (Math.PI / 180)) * aspect * spread;

  const positions = new Float32Array(columns * rows * 3);
  const thresholds = new Float32Array(columns * rows);
  const indices = new Uint32Array((columns - 1) * (rows - 1) * 6);

  let cell = 0;
  for (let row = 0; row < rows; row += 1) {
    const v = row / (rows - 1);
    const even = near + (far - near) * v;
    const perspective = 1 / (1 / near + (1 / far - 1 / near) * v);
    const distance = even * 0.5 + perspective * 0.5;
    const z = cameraZ - distance;
    for (let column = 0; column < columns; column += 1) {
      const x = ((column / (columns - 1)) * 2 - 1) * distance * slope;
      const i = row * columns + column;
      positions[i * 3] = x;
      positions[i * 3 + 1] = heightAt(x, z);
      positions[i * 3 + 2] = z;
      // Порог дизеринга: interleaved gradient noise, ровный и без заметной решётки
      const inner = 0.06711056 * column + 0.00583715 * row;
      const noise = 52.9829189 * (inner - Math.floor(inner));
      thresholds[i] = noise - Math.floor(noise);

      if (row < rows - 1 && column < columns - 1) {
        indices.set([i, i + 1, i + columns, i + 1, i + columns + 1, i + columns], cell);
        cell += 6;
      }
    }
  }

  const surface = new BufferGeometry();
  surface.setAttribute('position', new BufferAttribute(positions, 3));
  surface.setIndex(new BufferAttribute(indices, 1));
  surface.computeVertexNormals();

  const points = new BufferGeometry();
  points.setAttribute('position', surface.getAttribute('position'));
  points.setAttribute('normal', surface.getAttribute('normal'));
  points.setAttribute('aThreshold', new BufferAttribute(thresholds, 1));

  return { surface, points };
}
