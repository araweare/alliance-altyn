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
 * uCool гасит цвет слитка: 0 — полная яркость, 1 — тёмное стекло.
 */
export const BAR_FRAGMENT = /* glsl */ `
uniform float uTime, uSolid, uCool;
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

  // Остывший слиток: тёмное стекло без цвета, форма читается по рёбрам
  float grey = dot(color, vec3(0.3, 0.55, 0.15));
  vec3 cold = uSoft * (0.02 + 0.08 * grey) + uYellow * pow(1.0 - facing, 2.0) * 0.4;
  color = mix(color, cold, uCool);

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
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
