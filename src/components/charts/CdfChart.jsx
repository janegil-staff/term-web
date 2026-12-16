// src/components/charts/CdfChart.jsx
"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Cumulative distribution chart with a numeric x axis.
 * series: [{ name, color, points: [{ x, y }] }] with y in 0..1, sorted by x.
 */
export function CdfChart({ series, formatX = String, xLabel, height = 300 }) {
  const box = useRef(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState(null); // x value under the pointer

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pad = { top: 12, right: 20, bottom: 44, left: 48 };
  const w = width - pad.left - pad.right;
  const h = height - pad.top - pad.bottom;
  const xs = series.flatMap((s) => s.points.map((p) => p.x));
  let minX = Math.min(0, ...xs);
  const maxX = 0;
  if (minX === maxX) minX = -1;
  const x = (v) => pad.left + ((v - minX) / (maxX - minX)) * w;
  const y = (v) => pad.top + h - v * h;
  const tickSteps = w < 420 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]; // fewer labels on phones
  const xTicks = tickSteps.map((t) => minX + t * (maxX - minX));

  // Probability at a given x for a series (step lookup on the sorted points)
  const at = (points, v) => {
    let p = 0;
    for (const pt of points) if (pt.x <= v) p = pt.y;
    return p;
  };

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.touches?.[0]?.clientX ?? e.clientX) - rect.left;
    const v = minX + ((px - pad.left) / w) * (maxX - minX);
    setHover(Math.min(maxX, Math.max(minX, v)));
  };

  return (
    <div ref={box} className="relative w-full">
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        {series.map((s) => (
          <li key={s.name} className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: s.color }} />
            {s.name}
          </li>
        ))}
      </ul>
      <svg width={width} height={height} role="img" aria-label="Earnings at risk curve" className="block overflow-visible touch-none">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={pad.left + w} y1={y(t)} y2={y(t)} stroke="#e2e8f0" />
            <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate-500 text-[11px]">{Math.round(t * 100)}%</text>
          </g>
        ))}
        {xTicks.map((t, i) => (
          <text key={i} x={x(t)} y={pad.top + h + 18} textAnchor={i === 0 ? "start" : i === xTicks.length - 1 ? "end" : "middle"} className="fill-slate-600 text-[11px]">
            {formatX(t)}
          </text>
        ))}
        {xLabel && <text x={pad.left + w / 2} y={height - 6} textAnchor="middle" className="fill-slate-500 text-[11px]">{xLabel}</text>}

        {series.map((s) => (
          <polyline
            key={s.name}
            fill="none"
            stroke={s.color}
            strokeWidth="2"
            strokeLinejoin="round"
            points={s.points.map((p) => `${x(p.x)},${y(p.y)}`).join(" ")}
          />
        ))}

        {hover != null && (
          <>
            <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + h} stroke="#94a3b8" strokeDasharray="3 3" />
            {series.map((s) => (
              <circle key={s.name} cx={x(hover)} cy={y(at(s.points, hover))} r="4" fill={s.color} stroke="#fff" strokeWidth="2" />
            ))}
          </>
        )}
        <rect
          x={pad.left}
          y={pad.top}
          width={w}
          height={h}
          fill="transparent"
          onMouseMove={onMove}
          onTouchMove={onMove}
          onTouchStart={onMove}
          onMouseLeave={() => setHover(null)}
        />
      </svg>

      {hover != null && (
        <div
          className="pointer-events-none absolute z-10 min-w-52 rounded-md bg-white px-3 py-2 text-xs shadow-lg ring-1 ring-slate-200"
          style={{ top: 28, left: Math.min(Math.max(x(hover) + 12, 0), width - 220) }}
        >
          <div className="mb-1 font-semibold text-slate-900">Earnings ≤ {formatX(hover)}</div>
          {series.map((s) => (
            <div key={s.name} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
                {s.name}
              </span>
              <span className="font-medium tabular-nums text-slate-900">{(at(s.points, hover) * 100).toFixed(1)}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
