import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';

import { createBarGeometry } from '@/shared/scene';
import { createRandom } from './noise';

/** Лист новости, в единицах сцены */
const SHEET = { width: 1.62, height: 2.16, cell: 0.0185, fold: 0.34, layerGap: 0.026 } as const;

type Random = () => number;

interface InkCell {
  x: number;
  y: number;
  shade: number;
}

/** Строка «слов» разной длины с пробелами: издалека читается как текст. */
function isWord(u: number, line: number, end: number) {
  if (u > end) return false;
  const wave = Math.sin(u * 23 + line * 7.3) + Math.sin(u * 41 + line * 3.1);
  return wave > -1.25;
}

/** Снимок в новости: солнце и две горы, освещённые слева. Возвращает густоту растра, 0…1 */
function pictureLight(u: number, v: number) {
  if (Math.hypot((u - 0.2) * 2.06, v - 0.24) < 0.15) return 1;
  for (const peak of [
    { at: 0.38, top: 0.36 },
    { at: 0.72, top: 0.08 },
  ]) {
    if (v > peak.top + Math.abs(u - peak.at) * 1.75) return u < peak.at ? 0.95 : 0.38;
  }
  return v > 0.96 ? 0.95 : 0;
}

/** Из каких клеток состоит лист: рамка с загнутым углом, заголовок, снимок гор, строки текста. */
function sheetCells(random: Random): InkCell[] {
  const { width, height, cell, fold } = SHEET;
  const columns = Math.round(width / cell);
  const rows = Math.round(height / cell);
  const margin = 0.15;
  const cells: InkCell[] = [];

  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const px = column * cell;
      // py — расстояние от верхнего края
      const py = row * cell;
      const right = width - px;
      const corner = right + py;
      if (corner < fold) continue;

      const u = (px - margin) / (width - margin * 2);
      const inside = u >= 0 && u <= 1;
      let shade = 0;

      const onEdge =
        px < cell * 1.5 ||
        right < cell * 1.5 ||
        py < cell * 1.5 ||
        height - py < cell * 1.5 ||
        corner < fold + cell * 1.6;
      const onFold = (Math.abs(right - fold) < cell && py < fold) || Math.abs(py - fold) < cell;
      if (onEdge) shade = 1;
      else if (onFold && right < fold + cell) shade = 0.8;
      else if (inside && py > 0.2 && py < 0.29 && u < 0.64) shade = 1;
      else if (inside && py > 0.35 && py < 0.44 && u < 0.86) shade = 1;
      else if (inside && py > 0.56 && py < 1.2) {
        if (random() < pictureLight(u, (py - 0.56) / 0.64)) shade = 0.85;
      } else if (inside && py > 1.3 && py < height - 0.14) {
        const line = Math.floor((py - 1.3) / 0.1);
        const within = (py - 1.3) / 0.1 - line;
        const end = line === 6 ? 0.46 : 0.94 + Math.sin(line * 2.7) * 0.06;
        if (within < 0.42 && isWord(u, line, end)) shade = 0.7;
      }
      if (shade) cells.push({ x: px - width / 2, y: height / 2 - py, shade });
    }
  }

  // Перемешиваем: слои листа заполняются равномерно, а не сверху вниз
  for (let i = cells.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [cells[i], cells[j]] = [cells[j]!, cells[i]!];
  }
  return cells;
}

const CHAIN = { straight: 0.56, radius: 0.36, tube: 0.125 } as const;

/** Точка на поверхности одного звена: контур стадиона, обёрнутый трубкой. */
function linkPoint(random: Random, position: Vector3, normal: Vector3) {
  const { straight, radius, tube } = CHAIN;
  const arc = Math.PI * radius;
  const s = random() * (2 * straight + 2 * arc);
  const around = random() * Math.PI * 2;
  let cx: number;
  let cy: number;
  let ox: number;
  let oy: number;
  if (s < straight) {
    [cx, cy, ox, oy] = [radius, s - straight / 2, 1, 0];
  } else if (s < straight + arc) {
    const a = (s - straight) / radius;
    [ox, oy] = [Math.cos(a), Math.sin(a)];
    [cx, cy] = [ox * radius, straight / 2 + oy * radius];
  } else if (s < 2 * straight + arc) {
    [cx, cy, ox, oy] = [-radius, straight / 2 - (s - straight - arc), -1, 0];
  } else {
    const a = Math.PI + (s - 2 * straight - arc) / radius;
    [ox, oy] = [Math.cos(a), Math.sin(a)];
    [cx, cy] = [ox * radius, -straight / 2 + oy * radius];
  }
  const c = Math.cos(around);
  normal.set(ox * c, oy * c, Math.sin(around));
  position.set(cx, cy, 0).addScaledVector(normal, tube);
}

const AXIS_Y = new Vector3(0, 1, 0);
const AXIS_Z = new Vector3(0, 0, 1);

/** Два сцепленных звена наискосок: значок ссылки, но объёмный. */
function chainPoint(random: Random, position: Vector3, normal: Vector3) {
  linkPoint(random, position, normal);
  const side = random() < 0.5 ? 1 : -1;
  const twist = side > 0 ? 0.5 : -1;
  position.applyAxisAngle(AXIS_Y, twist);
  normal.applyAxisAngle(AXIS_Y, twist);
  position.y += side * 0.5;
  position.applyAxisAngle(AXIS_Z, -Math.PI / 4).multiplyScalar(0.98);
  normal.applyAxisAngle(AXIS_Z, -Math.PI / 4);
}

/**
 * Облако частиц, из которого собраны все состояния новости. У каждой частицы заранее известны
 * три места: в листе, в звене цепи и в слитке. Переходы между ними считает видеокарта.
 */
export function createNewsBody(count: number) {
  const random = createRandom(20261210);
  const cells = sheetCells(random);

  const sheet = new Float32Array(count * 3);
  const shade = new Float32Array(count);
  const chain = new Float32Array(count * 3);
  const chainNormal = new Float32Array(count * 3);
  const bar = new Float32Array(count * 3);
  const barNormal = new Float32Array(count * 3);
  const seed = new Float32Array(count * 4);

  const barGeometry = createBarGeometry();
  const sampler = new MeshSurfaceSampler(new Mesh(barGeometry)).build();
  const position = new Vector3();
  const normal = new Vector3();

  for (let i = 0; i < count; i += 1) {
    const cell = cells[i % cells.length]!;
    const layer = Math.floor(i / cells.length);
    sheet.set([cell.x, cell.y, -layer * SHEET.layerGap], i * 3);
    // Задние слои темнее: лист выглядит объёмной голограммой, а не картинкой
    shade[i] = cell.shade * (layer === 0 ? 1 : 0.42 * 0.72 ** (layer - 1));

    chainPoint(random, position, normal);
    position.toArray(chain, i * 3);
    normal.toArray(chainNormal, i * 3);

    sampler.sample(position, normal);
    position.toArray(bar, i * 3);
    normal.toArray(barNormal, i * 3);

    seed.set([random(), random(), random(), random()], i * 4);
  }
  barGeometry.dispose();

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(sheet, 3));
  geometry.setAttribute('aShade', new BufferAttribute(shade, 1));
  geometry.setAttribute('aChain', new BufferAttribute(chain, 3));
  geometry.setAttribute('aChainNormal', new BufferAttribute(chainNormal, 3));
  geometry.setAttribute('aBar', new BufferAttribute(bar, 3));
  geometry.setAttribute('aBarNormal', new BufferAttribute(barNormal, 3));
  geometry.setAttribute('aSeed', new BufferAttribute(seed, 4));
  return geometry;
}
