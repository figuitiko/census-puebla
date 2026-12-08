"use client";

import { useRef, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { TimelinePoint } from "../analytics";

const W = 640;
const H = 260;
const M = { l: 36, r: 14, t: 12, b: 28 };

const SERIES = [
  { key: "target", label: "Ritmo necesario", color: "var(--viz-muted)", dash: "5 4", width: 1.5 },
  { key: "sent", label: "Enviadas", color: "var(--state-submitted)", dash: undefined, width: 2 },
  { key: "approved", label: "Aprobadas", color: "var(--state-approved)", dash: undefined, width: 2 },
] as const;

const fmtDay = (day: string, long = false) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("es-MX", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    ...(long ? { year: "numeric" } : {}),
  });

function niceMax(value: number) {
  if (value <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(value / 4));
  const base = [1, 2, 2.5, 5, 10].find((m) => m * step * 4 >= value) ?? 10;
  return base * step * 4;
}

/**
 * Cumulative progress against the pace the campaign needs. One y-axis (cedulas), one x-axis (days).
 * Future days draw only the target line. Hover shows a crosshair and every series for that day.
 */
export function ProgressChart({ points }: { points: TimelinePoint[] }) {
  const frame = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const n = points.length;
  const max = niceMax(Math.max(1, ...points.flatMap((p) => [p.target, p.sent ?? 0, p.approved ?? 0])));
  const x = (i: number) => M.l + (n <= 1 ? 0 : (i / (n - 1)) * (W - M.l - M.r));
  const y = (v: number) => M.t + (1 - v / max) * (H - M.t - M.b);

  const path = (key: "target" | "sent" | "approved") =>
    points
      .flatMap((p, i) => (p[key] === null ? [] : [`${x(i).toFixed(1)},${y(p[key] as number).toFixed(1)}`]))
      .map((pt, i) => `${i === 0 ? "M" : "L"}${pt}`)
      .join(" ");

  const yTicks = [0, 1, 2, 3, 4].map((i) => (max / 4) * i);
  const xTicks = n <= 1 ? [0] : [...new Set([0, 1, 2, 3, 4].map((i) => Math.round(((n - 1) * i) / 4)))];
  const lastActual = points.findLastIndex((p) => p.sent !== null);
  const active = hover ?? (lastActual === -1 ? null : lastActual);
  const shown = active === null ? null : points[active];

  function onMove(event: React.PointerEvent<SVGSVGElement>) {
    const box = frame.current?.getBoundingClientRect();
    if (!box || n === 0) return;
    const px = ((event.clientX - box.left) / box.width) * W;
    const i = Math.round(((px - M.l) / (W - M.l - M.r)) * (n - 1));
    setHover(Math.min(n - 1, Math.max(0, i)));
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <svg width="18" height="4" aria-hidden>
              <line x1="0" y1="2" x2="18" y2="2" stroke={s.color} strokeWidth={s.width} strokeDasharray={s.dash} />
            </svg>
            <span className="text-muted-foreground">{s.label}</span>
            {shown && <span className="font-medium tabular-nums">{shown[s.key] ?? "—"}</span>}
          </li>
        ))}
        {shown && <li className="ml-auto text-muted-foreground">{fmtDay(shown.day, true)}</li>}
      </ul>

      <svg
        ref={frame}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y"
        role="img"
        aria-label="Avance acumulado de cédulas enviadas y aprobadas frente al ritmo necesario"
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {yTicks.map((v) => (
          <g key={v}>
            <line
              x1={M.l}
              x2={W - M.r}
              y1={y(v)}
              y2={y(v)}
              stroke={v === 0 ? "var(--viz-baseline)" : "var(--viz-grid)"}
              strokeWidth={1}
            />
            <text x={M.l - 6} y={y(v)} textAnchor="end" dominantBaseline="middle" fontSize="11" fill="var(--viz-muted)">
              {Number.isInteger(v) ? v : v.toFixed(1)}
            </text>
          </g>
        ))}
        {xTicks.map((i) => (
          <text
            key={i}
            x={x(i)}
            y={H - 8}
            textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
            fontSize="11"
            fill="var(--viz-muted)"
          >
            {fmtDay(points[i].day)}
          </text>
        ))}

        {SERIES.map((s) => (
          <path
            key={s.key}
            d={path(s.key)}
            fill="none"
            stroke={s.color}
            strokeWidth={s.width}
            strokeDasharray={s.dash}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {active !== null && (
          <g pointerEvents="none">
            <line x1={x(active)} x2={x(active)} y1={M.t} y2={H - M.b} stroke="var(--viz-baseline)" strokeWidth={1} />
            {SERIES.map((s) => {
              const v = points[active][s.key];
              return v === null ? null : (
                <circle key={s.key} cx={x(active)} cy={y(v)} r={4} fill={s.color} stroke="var(--viz-surface)" strokeWidth={2} />
              );
            })}
          </g>
        )}
      </svg>

      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground underline">Ver como tabla</summary>
        <div className="mt-2 max-h-72 overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Día</TableHead>
                {SERIES.map((s) => (
                  <TableHead key={s.key} className="text-right">
                    {s.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {points.map((p) => (
                <TableRow key={p.day}>
                  <TableCell>{fmtDay(p.day, true)}</TableCell>
                  {SERIES.map((s) => (
                    <TableCell key={s.key} className="text-right tabular-nums">
                      {p[s.key] ?? "—"}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </details>
    </div>
  );
}
