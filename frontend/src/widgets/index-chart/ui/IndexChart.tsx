'use client';

import { useQuery } from '@tanstack/react-query';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { curveMonotoneX } from '@visx/curve';
import { localPoint } from '@visx/event';
import { useParentSize } from '@visx/responsive';
import { scaleLinear, scaleTime } from '@visx/scale';
import { Area, Line, LinePath } from '@visx/shape';
import { useId, useMemo, useState, type PointerEvent, type ReactNode } from 'react';

import { eventQueries, type NewsEvent } from '@/entities/event';
import {
  INDEX_LEVELS,
  indexQueries,
  ScoreDelta,
  type IndexContribution,
  type IndexPoint,
} from '@/entities/impact-index';
import { useOpenEvent } from '@/features/open-event';
import { useSelectedDepartment } from '@/features/select-department';
import { PERIOD_LABELS, useSelectedPeriod } from '@/features/select-period';
import type { IndexLevel } from '@/shared/api';
import { BRAND_COLORS } from '@/shared/config';
import { formatDay, formatScore, formatShortDay, formatTime } from '@/shared/lib';
import { Skeleton } from '@/shared/ui';

const MARGIN = { top: 16, right: 16, bottom: 32, left: 40 };
/** Пороги уровней обстановки, как в INDEX_LEVELS */
const THRESHOLDS = [1, -1, -2.5];
const MAX_MARKERS = 6;

function levelOf(value: number): IndexLevel {
  if (value >= 1) return 'favorable';
  if (value > -1) return 'calm';
  if (value > -2.5) return 'attention';
  return 'reaction';
}

interface Marker {
  event: NewsEvent;
  delta: number;
  cx: number;
  cy: number;
}

function nearest(points: IndexPoint[], time: number) {
  let best = points[0]!;
  for (const point of points) {
    if (Math.abs(Date.parse(point.at) - time) < Math.abs(Date.parse(best.at) - time)) best = point;
  }
  return best;
}

const SERIES = [
  { id: 'value', label: 'Индекс', color: BRAND_COLORS.white },
  { id: 'positive', label: 'Возможности, сумма плюсов', color: BRAND_COLORS.norma },
  { id: 'negative', label: 'Риски, сумма минусов', color: BRAND_COLORS.avariya },
] as const;

/**
 * Индекс за период и две силы, которые его двигают: сумма плюсов и сумма минусов.
 * `lead` — главная цифра: на компьютере слева от подписи графика, на узком экране над ней.
 */
export function IndexChart({ lead }: { lead?: ReactNode }) {
  const period = useSelectedPeriod();
  const department = useSelectedDepartment();
  const { data: snapshot } = useQuery(indexQueries.snapshot({ period, department }));
  const { data: events } = useQuery(eventQueries.list({ period, department }));

  const first = snapshot?.history[0];
  const change = snapshot && first ? snapshot.value - first.value : 0;
  const hasSides = first?.positive !== undefined;

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:gap-12">
        {lead ? <div className="flex-none lg:w-80">{lead}</div> : null}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-6">
            <div className="flex flex-col gap-1">
              <h2 className="text-h4 text-white">Индекс {PERIOD_LABELS[period].long}</h2>
              <p className="text-body-sm text-gray-500">
                Точки — самые сильные события, их можно открыть.
              </p>
            </div>
            {snapshot ? (
              <div className="flex flex-col items-end gap-1">
                <ScoreDelta value={change} className="text-number-3" />
                <span className="text-caption whitespace-nowrap text-gray-500">
                  изменение {PERIOD_LABELS[period].long}
                </span>
              </div>
            ) : null}
          </div>
          {hasSides ? (
            <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-body-sm text-gray-400">
              {SERIES.map(({ id, label, color }) => (
                <li key={id} className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="h-0.5 w-4 rounded-pill"
                    style={{ backgroundColor: color }}
                  />
                  {label}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
      {/* График занимает всю высоту ячейки, какой бы длинной ни была соседняя */}
      <div className="relative mt-4 min-h-[300px] flex-1 *:absolute *:inset-0 md:min-h-[370px]">
        {snapshot && events ? (
          <Chart
            history={snapshot.history}
            events={events}
            contributions={snapshot.contributions}
          />
        ) : (
          <Skeleton />
        )}
      </div>
    </div>
  );
}

interface ChartProps {
  history: IndexPoint[];
  events: NewsEvent[];
  contributions: IndexContribution[];
}

function Chart({ history, events, contributions }: ChartProps) {
  const { parentRef, width, height } = useParentSize({ debounceTime: 50 });
  const clipId = useId();
  const openEvent = useOpenEvent();
  const [hover, setHover] = useState<IndexPoint | null>(null);
  const [hoverEvent, setHoverEvent] = useState<Marker | null>(null);

  const innerWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerHeight = Math.max(0, height - MARGIN.top - MARGIN.bottom);

  const { x, y, markers } = useMemo(() => {
    const times = history.map((p) => Date.parse(p.at));
    const values = history.flatMap((p) => [p.value, p.positive ?? 0, p.negative ?? 0]);
    const x = scaleTime({
      domain: [Math.min(...times), Math.max(...times)],
      range: [0, innerWidth],
    });
    const y = scaleLinear({
      domain: [
        Math.min(-3, Math.floor(Math.min(...values) - 0.5)),
        Math.max(1.5, Math.ceil(Math.max(...values) + 0.5)),
      ],
      range: [innerHeight, 0],
    });
    const start = Math.min(...times);
    const markers = contributions
      .flatMap(({ kind, refId, delta }): Marker[] => {
        const event = kind === 'event' ? events.find((e) => e.id === refId) : undefined;
        const at = event ? Date.parse(event.publishedAt) : 0;
        if (!event || at < start) return [];
        return [{ event, delta, cx: x(new Date(at)), cy: y(nearest(history, at).value) }];
      })
      .slice(0, MAX_MARKERS);
    return { x, y, markers };
  }, [history, events, contributions, innerWidth, innerHeight]);

  const zero = y(0);
  const getX = (p: IndexPoint) => x(new Date(p.at));
  const getY = (p: IndexPoint) => y(p.value);

  const onMove = (event: PointerEvent<SVGRectElement>) => {
    const point = localPoint(event);
    if (!point) return;
    setHover(nearest(history, x.invert(point.x - MARGIN.left).getTime()));
  };

  return (
    <div ref={parentRef} className="size-full">
      {width > 0 ? (
        <svg width={width} height={height} role="img" aria-label="График индекса за период">
          <defs>
            <clipPath id={clipId}>
              <rect x={0} y={0} width={innerWidth} height={innerHeight} />
            </clipPath>
          </defs>
          <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
            {THRESHOLDS.map((value) =>
              value > y.domain()[0]! && value < y.domain()[1]! ? (
                <Line
                  key={value}
                  from={{ x: 0, y: y(value) }}
                  to={{ x: innerWidth, y: y(value) }}
                  stroke={BRAND_COLORS.white}
                  strokeOpacity={0.08}
                  strokeDasharray="2 6"
                />
              ) : null,
            )}

            {(['positive', 'negative'] as const).map((side) => {
              const color = side === 'positive' ? BRAND_COLORS.norma : BRAND_COLORS.avariya;
              const getSide = (p: IndexPoint) => y(p[side] ?? 0);
              return (
                <g key={side} clipPath={`url(#${clipId})`}>
                  <Area
                    data={history}
                    x={getX}
                    y0={zero}
                    y1={getSide}
                    curve={curveMonotoneX}
                    fill={color}
                    fillOpacity={0.14}
                  />
                  <LinePath
                    data={history}
                    x={getX}
                    y={getSide}
                    curve={curveMonotoneX}
                    stroke={color}
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </g>
              );
            })}
            <Line
              from={{ x: 0, y: zero }}
              to={{ x: innerWidth, y: zero }}
              stroke={BRAND_COLORS.white}
              strokeOpacity={0.35}
            />
            <LinePath
              data={history}
              x={getX}
              y={getY}
              curve={curveMonotoneX}
              stroke={BRAND_COLORS.white}
              strokeWidth={2.5}
              strokeLinecap="round"
            />

            <AxisLeft
              scale={y}
              numTicks={5}
              tickFormat={(v) => formatScore(Number(v), { digits: 0 })}
              hideAxisLine
              hideTicks
              tickLabelProps={{
                fill: BRAND_COLORS.gray600,
                fontSize: 12,
                fontFamily: 'var(--font-number)',
                dx: -6,
              }}
            />
            <AxisBottom
              top={innerHeight}
              scale={x}
              numTicks={width < 640 ? 4 : 7}
              tickFormat={(v) => formatShortDay((v as Date).toISOString())}
              hideAxisLine
              hideTicks
              tickLabelProps={{
                fill: BRAND_COLORS.gray600,
                fontSize: 12,
                fontFamily: 'var(--font-sans)',
                dy: 8,
              }}
            />

            {hover ? (
              <g pointerEvents="none">
                <Line
                  from={{ x: getX(hover), y: 0 }}
                  to={{ x: getX(hover), y: innerHeight }}
                  stroke={BRAND_COLORS.white}
                  strokeOpacity={0.25}
                />
                <circle
                  cx={getX(hover)}
                  cy={getY(hover)}
                  r={5}
                  fill={BRAND_COLORS.white}
                  stroke={BRAND_COLORS.ink}
                  strokeWidth={2}
                />
              </g>
            ) : null}

            <rect
              width={innerWidth}
              height={innerHeight}
              fill="transparent"
              onPointerMove={onMove}
              onPointerLeave={() => setHover(null)}
            />

            {markers.map((marker) => {
              const { event, delta, cx, cy } = marker;
              return (
                <g
                  key={event.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Открыть событие: ${event.title}`}
                  className="cursor-pointer outline-none"
                  onClick={() => openEvent(event.id)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && openEvent(event.id)}
                  onPointerEnter={() => setHoverEvent(marker)}
                  onPointerLeave={() => setHoverEvent(null)}
                  onFocus={() => setHoverEvent(marker)}
                  onBlur={() => setHoverEvent(null)}
                >
                  <circle cx={cx} cy={cy} r={14} fill="transparent" />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={6}
                    fill={delta < 0 ? BRAND_COLORS.avariya : BRAND_COLORS.norma}
                    stroke={BRAND_COLORS.ink}
                    strokeWidth={2}
                  />
                </g>
              );
            })}
          </g>
        </svg>
      ) : null}

      {hoverEvent ? (
        <Tooltip left={MARGIN.left + hoverEvent.cx} top={MARGIN.top + hoverEvent.cy} width={width}>
          <span className="text-caption text-gray-400">
            {formatDay(hoverEvent.event.publishedAt)}, сейчас{' '}
            {formatScore(hoverEvent.delta, { digits: 2 })} к индексу
          </span>
          <span className="text-body-sm text-white">{hoverEvent.event.title}</span>
        </Tooltip>
      ) : hover ? (
        <Tooltip left={MARGIN.left + getX(hover)} top={MARGIN.top + getY(hover)} width={width}>
          <span className="text-caption text-gray-400">
            {formatDay(hover.at)}, {formatTime(hover.at)}
          </span>
          <span className="flex items-baseline gap-2">
            <span className="font-number text-h4 text-white">{formatScore(hover.value)}</span>
            <span className="text-caption text-gray-400">
              {INDEX_LEVELS[levelOf(hover.value)].label}
            </span>
          </span>
          {hover.positive !== undefined && hover.negative !== undefined ? (
            <span className="flex flex-col text-caption text-gray-300">
              <span>
                Возможности <ScoreDelta value={hover.positive} digits={1} />
              </span>
              <span>
                Риски <ScoreDelta value={hover.negative} digits={1} />
              </span>
            </span>
          ) : null}
        </Tooltip>
      ) : null}
    </div>
  );
}

function Tooltip({
  left,
  top,
  width,
  children,
}: {
  left: number;
  top: number;
  width: number;
  children: React.ReactNode;
}) {
  const flip = left > width - 280;
  return (
    <div
      className="pointer-events-none absolute z-10 flex max-w-64 flex-col gap-1 rounded-md border border-white/10 bg-graphite px-3 py-2 shadow-lg"
      style={{
        left: flip ? undefined : left + 14,
        right: flip ? width - left + 14 : undefined,
        top: Math.max(0, top - 24),
      }}
    >
      {children}
    </div>
  );
}
