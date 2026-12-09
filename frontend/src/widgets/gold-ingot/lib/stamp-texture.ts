import { CanvasTexture, LinearSRGBColorSpace, SRGBColorSpace } from 'three';

/** Соотношение сторон верхней грани слитка (длина × ширина с учётом сужения). */
const ASPECT = (2.4 * 0.84) / (1.2 * 0.76);
const W = 2048;
const H = Math.round(W / ASPECT);

interface StampCanvases {
  /** Карта высот: белое — поверхность, тёмное — вдавленные буквы */
  bump: CanvasTexture;
  /** Цвет: буквы чуть темнее, чтобы клеймо читалось и в тени */
  color: CanvasTexture;
}

function fontFamily() {
  const value = getComputedStyle(document.body).getPropertyValue('--font-onest').trim();
  return value || 'system-ui, sans-serif';
}

function drawStamp(ctx: CanvasRenderingContext2D, background: string, ink: string, blur: number) {
  const family = fontFamily();
  ctx.save();
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, W, H);
  ctx.filter = blur ? `blur(${blur}px)` : 'none';
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Рамка клейма
  const inset = H * 0.12;
  ctx.lineWidth = H * 0.018;
  ctx.beginPath();
  ctx.roundRect(inset * 1.3, inset, W - inset * 2.6, H - inset * 2, H * 0.06);
  ctx.stroke();

  // Главная надпись
  ctx.font = `800 ${Math.round(H * 0.34)}px ${family}`;
  ctx.letterSpacing = `${Math.round(H * 0.035)}px`;
  ctx.fillText('GOLD', W / 2, H * 0.52);

  // Верхняя и нижняя строки
  ctx.font = `600 ${Math.round(H * 0.075)}px ${family}`;
  ctx.letterSpacing = `${Math.round(H * 0.02)}px`;
  ctx.fillText('ALLIANCE ALTYN', W / 2, H * 0.24);
  ctx.textAlign = 'left';
  ctx.fillText('FINE 999.9', inset * 2.2, H * 0.8);
  ctx.textAlign = 'right';
  ctx.fillText('1 KG', W - inset * 2.2, H * 0.8);
  ctx.restore();
}

function canvas() {
  const element = document.createElement('canvas');
  element.width = W;
  element.height = H;
  return element;
}

/** Клеймо на верхней грани: рисуем на canvas, слиток получает его как рельеф и цвет. */
export function createStampTextures(): StampCanvases {
  const bump = new CanvasTexture(canvas());
  bump.colorSpace = LinearSRGBColorSpace;
  bump.anisotropy = 8;
  const color = new CanvasTexture(canvas());
  color.colorSpace = SRGBColorSpace;
  color.anisotropy = 8;
  return { bump, color };
}

/** Перерисовать клеймо (после загрузки шрифта). */
export function paintStampTextures({ bump, color }: StampCanvases) {
  const bumpCtx = (bump.image as HTMLCanvasElement).getContext('2d');
  const colorCtx = (color.image as HTMLCanvasElement).getContext('2d');
  if (!bumpCtx || !colorCtx) return;
  drawStamp(bumpCtx, 'white', 'black', 5); // карта высот, не цвет
  drawStamp(colorCtx, 'white', 'rgb(200 200 200)', 2); // множитель цвета золота
  bump.needsUpdate = true;
  color.needsUpdate = true;
}
