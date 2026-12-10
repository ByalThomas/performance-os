import { useId, useState } from 'react';
import type { WeeklyPoint } from '../analytics/metrics';
import { formatNumber, shortDate } from '../utils/format';

interface ChartProps {
  title: string;
  points: WeeklyPoint[];
  unit: string;
  /** Optional dashed reference line, for example a goal. */
  reference?: { value: number; label: string };
  /** Use for charts that span the full content width, so text keeps the same size. */
  wide?: boolean;
}

const BASE_W = 640;
const H = 240;
const PAD = { top: 16, right: 16, bottom: 28, left: 48 };

function niceScale(min: number, max: number) {
  const span = max - min || 1;
  const step = 10 ** Math.floor(Math.log10(span / 4));
  const nice = [1, 2, 2.5, 5, 10].map((m) => m * step).find((s) => span / s <= 5) ?? step * 10;
  const lo = Math.floor(min / nice) * nice;
  const hi = Math.ceil(max / nice) * nice;
  const ticks: number[] = [];
  for (let t = lo; t <= hi + nice / 2; t += nice) ticks.push(Math.round(t * 100) / 100);
  return { lo, hi, ticks };
}

function TableView({ points, unit }: { points: WeeklyPoint[]; unit: string }) {
  return (
    <details className="table-view">
      <summary>Show data table</summary>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Week of</th>
              <th scope="col">Value ({unit})</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.week}>
                <td>{p.week}</td>
                <td>{formatNumber(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function Empty({ title }: { title: string }) {
  return (
    <figure className="chart" style={{ margin: 0 }}>
      <figcaption>
        <h3>{title}</h3>
      </figcaption>
      <p className="muted small">No data for the current filters.</p>
    </figure>
  );
}

/** Single-series line chart with a snapping crosshair tooltip and a table view. */
export function LineChart({ title, points, unit, reference, wide }: ChartProps) {
  const W = wide ? 1100 : BASE_W;
  const [hover, setHover] = useState<number | null>(null);
  const descId = useId();
  if (points.length === 0) return <Empty title={title} />;

  const values = points.map((p) => p.value).concat(reference ? [reference.value] : []);
  const { lo, hi, ticks } = niceScale(Math.min(...values) * 0.97, Math.max(...values) * 1.02);
  const x = (i: number) => PAD.left + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  const first = points[0]!;
  const last = points.at(-1)!;
  const labelEvery = Math.ceil(points.length / 6);

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    points.forEach((_, i) => {
      if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    });
    setHover(best);
  };
  const hp = hover === null ? null : points[hover]!;

  return (
    <figure className="chart" style={{ margin: 0 }}>
      <figcaption>
        <h3>{title}</h3>
        <p id={descId} className="sr-only">
          {`${title}: ${points.length} weekly values from ${formatNumber(first.value)} to ${formatNumber(last.value)} ${unit}.`}
        </p>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={descId}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid-line" x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end">
              {formatNumber(t)}
            </text>
          </g>
        ))}
        <line className="axis-line" x1={PAD.left} x2={W - PAD.right} y1={H - PAD.bottom} y2={H - PAD.bottom} />
        {points.map((p, i) =>
          i % labelEvery === 0 ? (
            <text key={p.week} x={x(i)} y={H - 8} textAnchor="middle">
              {shortDate(p.week)}
            </text>
          ) : null,
        )}
        {reference && (
          <g>
            <line className="ref" x1={PAD.left} x2={W - PAD.right} y1={y(reference.value)} y2={y(reference.value)} />
            <text x={PAD.left + 6} y={y(reference.value) - 6} textAnchor="start">
              {reference.label}
            </text>
          </g>
        )}
        <path className="line" d={d} />
        <circle className="dot" cx={x(points.length - 1)} cy={y(last.value)} r={4.5} />
        <text x={x(points.length - 1) - 8} y={y(last.value) - 10} textAnchor="end" style={{ fill: 'var(--ink)' }}>
          {formatNumber(last.value)}
        </text>
        {hp && hover !== null && (
          <g>
            <line className="crosshair" x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={H - PAD.bottom} />
            <circle className="dot" cx={x(hover)} cy={y(hp.value)} r={5} />
          </g>
        )}
        <rect
          x={PAD.left}
          y={PAD.top}
          width={W - PAD.left - PAD.right}
          height={H - PAD.top - PAD.bottom}
          fill="transparent"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      {hp && hover !== null && (
        <div className="tooltip" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(hp.value) / H) * 100}%` }}>
          <strong>
            {formatNumber(hp.value)} {unit}
          </strong>
          Week of {hp.week}
        </div>
      )}
      <TableView points={points} unit={unit} />
    </figure>
  );
}

/** Single-series bar chart; each bar is focusable and has its own tooltip. */
export function BarChart({ title, points, unit, wide }: ChartProps) {
  const W = wide ? 1100 : BASE_W;
  const [hover, setHover] = useState<number | null>(null);
  const descId = useId();
  if (points.length === 0) return <Empty title={title} />;

  const max = Math.max(...points.map((p) => p.value));
  const { hi, ticks } = niceScale(0, max);
  const innerW = W - PAD.left - PAD.right;
  const slot = innerW / points.length;
  const bw = Math.max(2, slot - 2); // 2px gap between adjacent bars
  const y = (v: number) => PAD.top + (1 - v / hi) * (H - PAD.top - PAD.bottom);
  const base = H - PAD.bottom;
  const labelEvery = Math.ceil(points.length / 6);
  const hp = hover === null ? null : points[hover]!;

  return (
    <figure className="chart" style={{ margin: 0 }}>
      <figcaption>
        <h3>{title}</h3>
        <p id={descId} className="sr-only">
          {`${title}: ${points.length} weekly values, maximum ${formatNumber(max)} ${unit}.`}
        </p>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={descId}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid-line" x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end">
              {formatNumber(t)}
            </text>
          </g>
        ))}
        {points.map((p, i) => {
          const top = y(p.value);
          const h = Math.max(0, base - top);
          const r = Math.min(4, bw / 2, h);
          const x0 = PAD.left + i * slot + 1;
          // Rounded data-end (top), square at the baseline.
          const d = `M${x0},${base}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + bw - r}Q${x0 + bw},${top} ${x0 + bw},${top + r}V${base}Z`;
          return (
            <path
              key={p.week}
              className="bar"
              d={d}
              tabIndex={0}
              aria-label={`Week of ${p.week}: ${formatNumber(p.value)} ${unit}`}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
            />
          );
        })}
        <line className="axis-line" x1={PAD.left} x2={W - PAD.right} y1={base} y2={base} />
        {points.map((p, i) =>
          i % labelEvery === 0 ? (
            <text key={p.week} x={PAD.left + i * slot + slot / 2} y={H - 8} textAnchor="middle">
              {shortDate(p.week)}
            </text>
          ) : null,
        )}
      </svg>
      {hp && hover !== null && (
        <div
          className="tooltip"
          style={{ left: `${((PAD.left + hover * slot + slot / 2) / W) * 100}%`, top: `${(y(hp.value) / H) * 100}%` }}
        >
          <strong>
            {formatNumber(hp.value)} {unit}
          </strong>
          Week of {hp.week}
        </div>
      )}
      <TableView points={points} unit={unit} />
    </figure>
  );
}
