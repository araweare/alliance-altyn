/** Рельеф: свет решает, какие точки видны. Чем темнее склон, тем реже растр. */
export const RELIEF_VERTEX = /* glsl */ `
attribute float aThreshold;
uniform float uTime, uPixel, uScan, uGlow, uWave, uTintRadius, uTintAmount;
uniform vec3 uLight, uYellow, uOrange, uSoft, uTint;
varying vec3 vColor;

void main() {
  vec3 p = position;
  float r = length(p.xz);

  // Волна от слитка расходится по местности, когда готов результат
  float front = exp(-pow((r - uWave) * 1.25, 2.0)) * step(0.01, uWave) * smoothstep(15.0, 6.0, uWave);
  // Во время разбора карьер втягивает: кольца бегут к центру
  float pull = pow(0.5 + 0.5 * sin(r * 2.4 + uTime * 3.4), 12.0) * uScan * exp(-r * 0.14);
  // Изолинии: срезы высоты медленно поднимаются по склонам
  float slice = abs(fract(p.y * 1.55 - uTime * 0.32) - 0.5);
  float contour = (1.0 - smoothstep(0.02, 0.1, slice)) * uScan;
  p.y += front * 0.2;

  vec4 view = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  vec2 screen = gl_Position.xy / gl_Position.w;

  float away = -view.z;
  float fog = smoothstep(26.0, 14.0, away);
  float sides = smoothstep(1.12, 0.66, abs(screen.x));
  float bottom = smoothstep(-0.98, -0.4, screen.y);

  float sun = max(dot(normal, uLight), 0.0);
  vec3 toCore = vec3(0.0, 0.35, 0.0) - position;
  float coreDistance = length(toCore);
  float core = max(dot(normal, toCore / coreDistance), 0.0) / (1.0 + coreDistance * coreDistance * 0.22);

  // Вершины ярче низин, чтобы гряда читалась на тёмном фоне
  float light = (0.05 + 1.05 * sun * sun + 0.3 * smoothstep(0.25, 1.5, position.y)) * fog;
  light += contour * 0.55 * fog + pull * 0.5;
  light *= sides * bottom;
  light += core * uGlow * 1.5 * mix(0.35, 1.0, bottom) + front * 0.8 * sides;

  if (light < aThreshold + 0.02) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }

  float heat = smoothstep(0.05, 0.75, light);
  vec3 color = mix(uOrange, uYellow, heat);
  color = mix(color, uSoft, smoothstep(0.85, 1.7, light) * 0.6);
  float tinted = smoothstep(uTintRadius + 0.9, uTintRadius - 0.9, r) * uTintAmount;
  color = mix(color, uTint * (0.55 + 0.75 * heat), tinted);
  vColor = color * mix(0.5, 1.0, fog);
  gl_PointSize = uPixel * mix(1.25, 1.75, smoothstep(18.0, 5.0, away));
}
`;

/** Квадратные точки, как пиксели растра в брендбуке. */
export const POINT_FRAGMENT = /* glsl */ `
varying vec3 vColor;
void main() {
  gl_FragColor = vec4(vColor, 1.0);
  #include <colorspace_fragment>
}
`;

/** Новость: лист или звено цепи → воронка → слиток. */
export const BODY_VERTEX = /* glsl */ `
attribute float aShade;
attribute vec3 aChain, aChainNormal, aBar, aBarNormal;
attribute vec4 aSeed;
uniform float uTime, uPixel, uChain, uVortex, uBar, uSolid, uDrag;
uniform vec3 uLight, uYellow, uOrange, uSoft;
varying vec3 vColor;

// Частицы стартуют не одновременно: order задаёт очередь, 0 — первые
float staged(float progress, float order) {
  return smoothstep(0.0, 1.0, clamp(progress * 1.9 - order * 0.9, 0.0, 1.0));
}

vec3 drift(vec3 p, float t) {
  return vec3(
    sin(p.y * 2.7 + t + aSeed.x * 6.28),
    sin(p.z * 2.3 + t * 0.8 + aSeed.y * 6.28),
    cos(p.x * 2.9 + t * 1.1 + aSeed.z * 6.28)
  );
}

void main() {
  // Лист слегка изгибается, слои расходятся, когда над сценой держат файл
  vec3 sheet = position;
  sheet.z = position.z * (1.0 + uDrag * 1.3) + sin(sheet.x * 1.9 + uTime * 0.7) * 0.07
    + cos(sheet.y * 1.4 + uTime * 0.5) * 0.04;

  float toChain = staged(uChain, aSeed.x);
  vec3 rest = mix(sheet, aChain, toChain);
  rest += drift(rest, uTime) * 0.34 * sin(3.14159 * toChain);

  // Воронка: частицы по спирали уходят в карьер и появляются сверху снова
  float life = fract(aSeed.y + uTime * (0.16 + aSeed.z * 0.1));
  float fall = life * life * 0.65 + life * 0.35;
  float radius = mix(1.6, 0.07, pow(fall, 0.5)) * (0.5 + 0.62 * aSeed.w);
  float angle = aSeed.x * 6.28318 + life * 11.0 + uTime * 0.5;
  vec3 vortex = vec3(cos(angle) * radius, mix(3.5, -3.3, fall), sin(angle) * radius);

  float order = mix(aSeed.x, clamp((rest.y + 1.1) / 2.2, 0.0, 1.0), 0.72);
  float toVortex = staged(uVortex, order);
  vec3 p = mix(rest, vortex, toVortex);
  p += drift(p, uTime * 1.6) * 0.3 * sin(3.14159 * toVortex);

  float toBar = staged(uBar, mix(aSeed.z, clamp(aBar.y * 0.52 + 0.5, 0.0, 1.0), 0.7));
  p = mix(p, aBar, toBar);
  p += drift(p, uTime * 1.4) * 0.22 * sin(3.14159 * toBar);

  vec4 view = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;

  vec3 chainNormal = normalize(normalMatrix * aChainNormal);
  vec3 barNormal = normalize(normalMatrix * aBarNormal);
  float rim = pow(1.0 - abs(chainNormal.z), 2.0);
  float chainLight = 0.1 + 0.85 * max(dot(chainNormal, uLight), 0.0) + rim * 0.35;
  if (chainNormal.z < -0.1) chainLight = 0.0;
  float barLight = 0.35 + 0.65 * max(dot(barNormal, uLight), 0.0);
  float vortexLight = 0.35 + 0.65 * fall;

  // Пробегающая по листу строка света: система ждёт, когда ей дадут новость
  float scan = exp(-pow((position.y - mix(1.5, -1.5, fract(uTime * 0.16))) * 5.0, 2.0));
  float sheetLight = aShade * (0.72 + 0.5 * scan) + uDrag * 0.12;

  float light = mix(sheetLight, chainLight, toChain);
  light = mix(light, vortexLight, toVortex);
  light = mix(light, barLight, toBar);

  // У объёмных форм свет показываем густотой точек, у листа — яркостью
  float volume = max(toChain * (1.0 - toVortex), toBar);
  float hidden = step(light, aSeed.w * volume);
  // Когда слиток застыл, пыль с него исчезает
  hidden = max(hidden, step(0.5 + aSeed.x * 0.5, uSolid));
  if (hidden > 0.5) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }

  vec3 color = mix(uOrange, uYellow, smoothstep(0.1, 0.6, light));
  color = mix(color, uSoft, smoothstep(0.7, 1.15, light) * 0.75);
  vColor = color * mix(0.25, 1.0, smoothstep(0.0, 0.55, light));
  gl_PointSize = uPixel * mix(1.75, 1.4, toVortex * (1.0 - toBar));
}
`;

export const BAR_VERTEX = /* glsl */ `
varying vec3 vLocal, vNormalView, vView;
void main() {
  vLocal = position;
  vNormalView = normalMatrix * normal;
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vView = -view.xyz;
  gl_Position = projectionMatrix * view;
}
`;

/**
 * Матовое «стеклянное» золото из брендбука: свет живёт внутри объёма, рёбра светлее,
 * верх уходит в красный. Проявляется снизу вверх тем же растром, что и карьер.
 */
export const BAR_FRAGMENT = /* glsl */ `
uniform float uTime, uSolid;
uniform vec3 uHalf, uLight, uYellow, uOrange, uSoft, uRed;
varying vec3 vLocal, vNormalView, vView;

float grain(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void main() {
  vec3 q = vLocal / uHalf;
  float noise = grain(gl_FragCoord.xy);
  float line = uSolid * 1.5 - 0.25;
  float height = q.y * 0.5 + 0.5;
  if (height + (noise - 0.5) * 0.36 > line) discard;

  vec3 n = normalize(vNormalView);
  vec3 v = normalize(vView);
  float facing = max(dot(n, v), 0.0);

  vec3 warm = q - vec3(0.25 + 0.2 * sin(uTime * 0.31), -0.35 + 0.22 * sin(uTime * 0.23), 0.4);
  vec3 ember = q - vec3(-0.15 + 0.2 * sin(uTime * 0.27), 1.0, 0.1);
  float inner = exp(-dot(warm, warm) * 0.75);
  float red = exp(-dot(ember, ember) * 1.15);

  vec3 color = mix(uOrange, uYellow, smoothstep(0.12, 0.8, inner));
  color = mix(color, uRed, red * 0.8);
  color = mix(color, uSoft, smoothstep(0.75, 1.0, inner) * 0.35);
  color *= 0.7 + 0.32 * max(dot(n, uLight), 0.0);
  // Рёбра и край силуэта просвечивают
  color = mix(color, uSoft, pow(1.0 - facing, 2.6) * 0.5);
  color = mix(color, uYellow, pow(1.0 - facing, 1.4) * 0.35);
  color *= 1.0 + (noise - 0.5) * 0.07;
  // Кромка застывания
  color = mix(color, uSoft, smoothstep(line - 0.14, line, height) * step(line, 1.15) * 0.8);

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

export const GLOW_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const GLOW_FRAGMENT = /* glsl */ `
uniform float uAmount;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float alpha = pow(max(1.0 - d, 0.0), 2.4) * uAmount;
  // Шум убирает полосы на тёмном градиенте
  alpha += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 1.0));
  #include <colorspace_fragment>
}
`;
