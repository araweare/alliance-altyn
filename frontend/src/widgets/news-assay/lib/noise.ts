/** Детерминированный шум: рельеф должен быть одинаковым при каждом открытии страницы. */
function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function valueNoise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const top = hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u;
  const bottom = hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u;
  return top * (1 - v) + bottom * v;
}

/** Сумма октав, 0…1 */
export function fbm(x: number, y: number, octaves: number) {
  let sum = 0;
  let amplitude = 0.5;
  let total = 0;
  let fx = x;
  let fy = y;
  for (let i = 0; i < octaves; i += 1) {
    sum += valueNoise(fx, fy) * amplitude;
    total += amplitude;
    amplitude *= 0.5;
    fx = fx * 2.03 + 17.1;
    fy = fy * 2.03 + 9.2;
  }
  return sum / total;
}

/** Острые хребты вместо округлых холмов, 0…1 */
export function ridged(x: number, y: number, octaves: number) {
  let sum = 0;
  let amplitude = 0.5;
  let total = 0;
  let fx = x;
  let fy = y;
  for (let i = 0; i < octaves; i += 1) {
    const ridge = 1 - Math.abs(valueNoise(fx, fy) * 2 - 1);
    sum += ridge * ridge * amplitude;
    total += amplitude;
    amplitude *= 0.5;
    fx = fx * 2.07 + 11.3;
    fy = fy * 2.07 + 5.7;
  }
  return sum / total;
}

/** Повторяемый генератор случайных чисел (mulberry32) */
export function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
