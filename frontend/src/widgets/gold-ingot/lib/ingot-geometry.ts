import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Размеры слитка в условных единицах: длина × высота × ширина основания. */
export const INGOT = { length: 2.4, height: 0.62, width: 1.2, radius: 0.08 } as const;

/** Насколько верхняя грань меньше основания: литой слиток сужается кверху. */
const TOP_SCALE = { x: 0.84, z: 0.76 } as const;

/**
 * Слиток-трапеция со скруглёнными рёбрами. Берём скруглённый параллелепипед и сужаем его кверху.
 * Нормали пересчитываем через обратную транспонированную матрицу Якоби этого сужения,
 * чтобы блики на рёбрах остались гладкими (computeVertexNormals дал бы швы между гранями).
 * Группы граней от BoxGeometry сохраняются: индекс 2 — верхняя грань с клеймом.
 */
export function createIngotGeometry() {
  const { length, height, width, radius } = INGOT;
  const geometry = new RoundedBoxGeometry(length, height, width, 10, radius);
  const position = geometry.attributes.position!;
  const normal = geometry.attributes.normal!;

  const kx = (TOP_SCALE.x - 1) / height;
  const kz = (TOP_SCALE.z - 1) / height;

  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const t = y + height / 2;
    const fx = 1 + kx * t;
    const fz = 1 + kz * t;
    position.setXYZ(i, x * fx, y, z * fz);

    const nx = normal.getX(i);
    const ny = normal.getY(i);
    const nz = normal.getZ(i);
    const tx = nx / fx;
    const ty = ny - (x * kx * nx) / fx - (z * kz * nz) / fz;
    const tz = nz / fz;
    const len = Math.hypot(tx, ty, tz) || 1;
    normal.setXYZ(i, tx / len, ty / len, tz / len);
  }

  position.needsUpdate = true;
  normal.needsUpdate = true;
  geometry.computeBoundingSphere();
  return geometry;
}
