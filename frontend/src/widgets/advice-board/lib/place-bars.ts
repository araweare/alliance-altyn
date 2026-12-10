import { BAR } from '@/shared/scene';

/** Совет в сцене */
export interface AdviceBar {
  id: string;
  title: string;
  /** Сколько пунктов индекса дают события этого совета, со знаком */
  influence: number;
  /** Каким по счёту сделан, с нуля. null — ещё в работе */
  doneOrder: number | null;
  /** Не скрыт фильтром */
  shown: boolean;
}

export interface BarPlace {
  x: number;
  y: number;
  z: number;
  /** Высота относительно полного слитка */
  height: number;
  scale: number;
  /** Лежит в штабеле сделанных */
  lying: boolean;
}

/** Расстояние между слитками в ряду */
const STEP = 1.32;
/** Штабель сделанных: по три слитка в слое, мельче тех, что в работе */
const PILE = { scale: 0.6, perLayer: 3, gap: 0.05, margin: 0.5 } as const;

/**
 * Кто где стоит. Слитки в работе — в ряд, высота показывает силу влияния.
 * Сделанные лежат штабелем справа. Всё вместе по центру.
 */
export function placeBars(bars: AdviceBar[]) {
  const strongest = Math.max(...bars.map((b) => Math.abs(b.influence)), 0.01);
  const standing = bars.filter((b) => b.shown && b.doneOrder === null);
  const lying = bars
    .filter((b) => b.shown && b.doneOrder !== null)
    .sort((a, b) => a.doneOrder! - b.doneOrder!);

  const pileStep = (BAR.width + PILE.gap) * PILE.scale;
  const pile = lying.length ? pileStep * PILE.perLayer : 0;
  const row = standing.length * STEP;
  const width = row + (pile && row ? PILE.margin : 0) + pile;

  const places = new Map<string, BarPlace>();
  standing.forEach((bar, i) => {
    const height = 0.34 + 1.0 * (Math.abs(bar.influence) / strongest) ** 0.7;
    places.set(bar.id, {
      x: -width / 2 + STEP * (i + 0.5),
      y: (BAR.height * height) / 2,
      z: 0,
      height,
      scale: 1,
      lying: false,
    });
  });
  lying.forEach((bar, i) => {
    places.set(bar.id, {
      x: width / 2 - pile + pileStep * ((i % PILE.perLayer) + 0.5),
      y: BAR.depth * PILE.scale * (Math.floor(i / PILE.perLayer) + 0.5),
      z: 0,
      height: 1,
      scale: PILE.scale,
      lying: true,
    });
  });
  return { places, width };
}
