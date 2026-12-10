import { BufferAttribute, BufferGeometry } from 'three';

/** Событие в керне, сверху вниз: сначала новые */
export interface CoreVein {
  id: string;
  title: string;
  impact: number;
  /** День, к которому относится: между днями керн надломлен */
  day: string;
}

/** Сколько керна приходится на одно событие */
export const VEIN_STEP = 0.46;
export const CORE_RADIUS = 1;
/** Порода сверху и снизу, где событий нет */
const MARGIN = 0.9;
/** Точек на единицу поверхности: стоящий керн крупнее, ему нужно больше */
const DENSITY = { standing: 1700, lying: 420 } as const;

/** Псевдослучайное число от номера: одно и то же событие всегда выглядит одинаково */
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Наклон жилы: плоскость режет столбик под углом */
const veinAt = (i: number, angle: number) =>
  -i * VEIN_STEP + (hash(i + 3) - 0.5) * 0.5 * Math.cos(angle - hash(i) * 6.283);

/**
 * Керн — столбик породы из скважины. Глубина — время, жила — событие: толще жила — сильнее влияние.
 * Точки как в фирменном рельефе: свет посчитан заранее, порог решает, видна ли точка.
 */
export function createCore(veins: CoreVein[], lying: boolean) {
  const top = MARGIN;
  const length = Math.max(veins.length - 1, 0) * VEIN_STEP + MARGIN * 2;
  const breaks = veins.flatMap((v, i) =>
    i && veins[i - 1]!.day !== v.day ? [-(i - 0.5) * VEIN_STEP] : [],
  );
  const total = Math.round(
    2 * Math.PI * CORE_RADIUS * length * DENSITY[lying ? 'lying' : 'standing'],
  );

  const position: number[] = [];
  const normal: number[] = [];
  const vein: number[] = [];
  const grain: number[] = [];
  let seed = 11;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  for (let k = 0; k < total; k += 1) {
    const angle = random() * Math.PI * 2;
    const y = top - random() * length;
    // Скол неровный, поэтому граница дня слегка гуляет по окружности
    const chip = 0.03 * Math.sin(angle * 3 + y) + 0.02 * Math.sin(angle * 7);
    if (breaks.some((b) => Math.abs(y + chip - b) < 0.035)) continue;

    const near = Math.round(-y / VEIN_STEP);
    let id = -1;
    let closest = Infinity;
    for (let i = Math.max(0, near - 1); i <= Math.min(veins.length - 1, near + 1); i += 1) {
      const distance = Math.abs(y - veinAt(i, angle));
      if (distance < closest) {
        closest = distance;
        id = i;
      }
    }
    const impact = id < 0 ? 0 : veins[id]!.impact;
    const half = 0.045 + 0.04 * Math.abs(impact);
    const fill = impact ? Math.min(1, Math.max(0, (half - closest) / (half * 0.5) + 0.5)) : 0;

    const rough =
      0.018 * Math.sin(angle * 5 + y * 9) + 0.012 * Math.sin(angle * 11 - y * 17) + 0.02 * fill;
    const r = CORE_RADIUS + rough;
    position.push(Math.cos(angle) * r, y, Math.sin(angle) * r);
    normal.push(Math.cos(angle), 0, Math.sin(angle));
    // Слоистость породы между жилами
    const strata = 0.5 + 0.5 * Math.sin(y * 13 + Math.sin(angle * 2) * 0.8 + Math.sin(y * 3.1) * 2);
    vein.push(id, fill * Math.sign(impact), strata);
    grain.push(random());
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('aVein', new BufferAttribute(new Float32Array(vein), 3));
  geometry.setAttribute('aGrain', new BufferAttribute(new Float32Array(grain), 1));
  return { geometry, length, top };
}

export const CORE_VERTEX = /* glsl */ `
// номер события, заполнение жилы со знаком влияния, слоистость
attribute vec3 aVein;
attribute float aGrain;
uniform float uPixel, uCurrent, uHover, uReveal;
uniform vec3 uYellow, uOrange, uSoft, uRisk, uChance;
varying vec3 vColor;

void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * view;
  vec3 n = normalize(normalMatrix * normal);
  float facing = dot(n, normalize(-view.xyz));
  float screen = gl_Position.y / gl_Position.w;

  float fill = abs(aVein.y);
  float sun = max(dot(n, normalize(vec3(-0.55, 0.25, 0.8))), 0.0);
  float rim = pow(1.0 - max(facing, 0.0), 3.0);

  // Открытое на экране событие светится, соседние гаснут с расстоянием
  float away = aVein.x - uCurrent;
  float current = exp(-away * away * 1.6);
  float hover = 1.0 - min(abs(aVein.x - uHover), 1.0);
  float lit = max(current, hover);

  float rock = 0.03 + 0.62 * sun * sun * (0.3 + 0.7 * aVein.z) + 0.2 * rim;
  float light = mix(rock, (0.3 + 0.6 * sun) * (0.65 + 0.6 * lit), fill);
  light *= smoothstep(1.02, 0.72, abs(screen));

  // Бур идёт сверху вниз
  float drilled = step(-position.y, uReveal + aGrain * 0.5);
  if (facing < 0.02 || drilled < 0.5 || light < aGrain) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }
  vec3 stone = mix(uOrange * 0.55, uYellow, smoothstep(0.1, 0.7, light));
  vec3 ore = aVein.y < 0.0 ? uRisk * 1.25 : uChance * 1.35;
  ore = mix(ore, uSoft, lit * 0.28 * smoothstep(0.3, 1.0, light));
  vColor = mix(stone * 0.8, ore, step(0.45, fill));
  gl_PointSize = uPixel * (1.6 + 0.5 * fill * lit);
}
`;
