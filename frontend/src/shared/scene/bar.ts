import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Стеклянный слиток стоит вертикально, как в брендбуке (стр. 21 и 23). */
export const BAR = { width: 0.98, height: 1.92, depth: 0.66, radius: 0.1 } as const;

/** Передняя грань меньше задней: литой слиток сужается. */
const FRONT_SCALE = { x: 0.74, y: 0.87 } as const;

export function createBarGeometry() {
  const { width, height, depth, radius } = BAR;
  const geometry = new RoundedBoxGeometry(width, height, depth, 8, radius);
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const kx = (FRONT_SCALE.x - 1) / depth;
  const ky = (FRONT_SCALE.y - 1) / depth;

  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const t = position.getZ(i) + depth / 2;
    const fx = 1 + kx * t;
    const fy = 1 + ky * t;
    position.setXY(i, x * fx, y * fy);

    // Нормали через обратную транспонированную матрицу сужения, чтобы рёбра остались гладкими
    const nx = normal.getX(i) / fx;
    const ny = normal.getY(i) / fy;
    const nz = normal.getZ(i) - x * kx * nx - y * ky * ny;
    const length = Math.hypot(nx, ny, nz) || 1;
    normal.setXYZ(i, nx / length, ny / length, nz / length);
  }
  return geometry;
}
