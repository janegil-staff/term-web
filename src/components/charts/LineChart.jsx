// src/components/charts/LineChart.jsx
"use client";

import { useEffect, useRef, useState } from "react";

// Categorical slots 1–4 of the validated default palette (light surface)
export const SERIES_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600"];

function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

/**
 * Small SVG line chart with a hover crosshair and tooltip.
 * series: [{ name, color, values: number[] }] aligned with xLabels.
 */
export function LineChart({ xLabels, series, format = (v) => String(v), yLabel, xLabel, height = 260 }) {
  const box = useRef(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pad = { top: 12, right: 16, bottom: xLabel ? 44 : 28, left: 64 };
  const w = width - pad.left - pad.right;
  const h = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values)));
  const n = xLabels.length;
  const x = (i) => pad.left + (n === 1 ? w / 2 : (i / (n - 1)) * w);
  const y = (v) => pad.top + h - (v / max) * h;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const step = n > 1 ? w / (n - 1) : w;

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
      <svg width={width} height={height} role="img" aria-label={series.map((s) => s.name).join(", ")} className="block overflow-visible">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={pad.left + w} y1={y(t)} y2={y(t)} stroke="#e2e8f0" strokeWidth="1" />
            <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate-500 text-[11px]">{format(t)}</text>
          </g>
        ))}
        {xLabels.map((l, i) => (
          <text key={l} x={x(i)} y={pad.top + h + 18} textAnchor="middle" className="fill-slate-600 text-[11px]">{l}</text>
        ))}
        {xLabel && <text x={pad.left + w / 2} y={height - 6} textAnchor="middle" className="fill-slate-500 text-[11px]">{xLabel}</text>}
        {yLabel && (
          <text transform={`translate(12 ${pad.top + h / 2}) rotate(-90)`} textAnchor="middle" className="fill-slate-500 text-[11px]">{yLabel}</text>
        )}

        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + h} stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 3" />}

        {series.map((s) => (
          <g key={s.name}>
            {n > 1 && (
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
              />
            )}
            {s.values.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r={hover === i ? 5 : 4} fill={s.color} stroke="#fff" strokeWidth="2" />
            ))}
          </g>
        ))}

        {/* Hit areas, wider than the marks */}
        {xLabels.map((l, i) => (
          <rect
            key={l}
            x={x(i) - step / 2}
            y={pad.top}
            width={step}
            height={h}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onTouchStart={() => setHover(i)}
          />
        ))}
      </svg>

      {hover != null && (
        <div
          className="pointer-events-none absolute z-10 min-w-44 rounded-md bg-white px-3 py-2 text-xs shadow-lg ring-1 ring-slate-200"
          style={{
            top: 28,
            left: Math.min(Math.max(x(hover) + 12, 0), width - 190),
          }}
        >
          <div className="mb-1 font-semibold text-slate-900">{xLabels[hover]}</div>
          {series.map((s) => (
            <div key={s.name} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
                {s.name}
              </span>
              <span className="font-medium tabular-nums text-slate-900">{format(s.values[hover])}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
