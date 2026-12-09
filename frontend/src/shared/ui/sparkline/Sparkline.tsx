'use client';

import { curveMonotoneX } from '@visx/curve';
import { scaleLinear } from '@visx/scale';
import { LinePath } from '@visx/shape';

/** Маленький график без осей: только форма изменения. */
export function Sparkline({
  values,
  color,
  width = 96,
  height = 28,
  fluid = false,
  className,
}: {
  values: number[];
  color: string;
  width?: number;
  height?: number;
  /** Растянуть на ширину родителя */
  fluid?: boolean;
  className?: string;
}) {
  if (values.length < 2) return null;
  const x = scaleLinear({ domain: [0, values.length - 1], range: [1, width - 1] });
  const y = scaleLinear({
    domain: [Math.min(...values), Math.max(...values)],
    range: [height - 2, 2],
  });
  return (
    <svg
      width={fluid ? '100%' : width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden
      className={className}
    >
      <LinePath
        data={values}
        x={(_, i) => x(i)}
        y={(v) => y(v)}
        curve={curveMonotoneX}
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
