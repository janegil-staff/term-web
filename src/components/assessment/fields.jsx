// src/components/assessment/fields.jsx
"use client";

import { useEffect, useId, useState } from "react";
import { inputClass } from "@/components/ui";
import { textOn } from "@/components/strategy/shared";

export const cx = (...c) => c.filter(Boolean).join(" ");

export const textareaClass =
  "block w-full resize-y rounded-md border-0 bg-white px-3 py-2 text-base text-slate-900 ring-1 ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600 sm:text-sm";

const grouped = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** Number box that shows 1,000,000 while idle and plain digits while typing. */
export function NumberInput({ value, onChange, min = 0, step, suffix, className, ...props }) {
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState(String(value ?? 0));

  useEffect(() => {
    if (!focused) setText(String(value ?? 0));
  }, [value, focused]);

  return (
    <div className="relative">
      <input
        {...props}
        inputMode="decimal"
        value={focused ? text : grouped.format(Number(value) || 0)}
        onFocus={(e) => {
          setFocused(true);
          setText(String(value ?? 0));
          requestAnimationFrame(() => e.target.select());
        }}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^\d.,-]/g, "").replace(/,/g, ".");
          setText(raw);
          const n = Number(raw);
          if (raw !== "" && Number.isFinite(n)) onChange(Math.max(min, n));
          if (raw === "") onChange(0);
        }}
        className={cx(inputClass, "text-right tabular-nums", suffix && "pr-12", className)}
      />
      {suffix && (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-400">{suffix}</span>
      )}
    </div>
  );
}

export function Labeled({ label, hint, children, className }) {
  return (
    <label className={cx("block min-w-0", className)}>
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function Section({ title, description, actions, children }) {
  return (
    <section className="rounded-lg bg-white p-4 ring-1 ring-slate-200 sm:p-5">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
          {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

export function Metric({ label, value, sub, tone = "slate", big = false }) {
  const tones = {
    slate: "bg-slate-50 ring-slate-200 text-slate-900",
    green: "bg-emerald-50 ring-emerald-200 text-emerald-800",
    red: "bg-red-50 ring-red-200 text-red-800",
    blue: "bg-brand-50 ring-brand-100 text-brand-900",
  };
  return (
    <div className={cx("rounded-lg px-3 py-2.5 ring-1", tones[tone])}>
      <div className="text-[11px] font-semibold uppercase tracking-wide opacity-70">{label}</div>
      <div className={cx("mt-0.5 font-semibold tabular-nums", big ? "text-xl sm:text-2xl" : "text-base")}>{value}</div>
      {sub && <div className="mt-0.5 text-xs opacity-75">{sub}</div>}
    </div>
  );
}

/** Coloured box with a risk level and what it means. */
export function LevelPanel({ level, title = "Risk level" }) {
  if (!level) return null;
  return (
    <div className="rounded-lg p-3" style={{ backgroundColor: level.color, color: textOn(level.color) }}>
      <div className="text-[11px] font-semibold uppercase tracking-wide opacity-75">{title}</div>
      <div className="text-lg font-semibold">{level.label}</div>
      {level.description && <p className="mt-1 text-sm leading-snug opacity-90">{level.description}</p>}
    </div>
  );
}

/** Two or three options as a segmented control. */
export function Segmented({ value, options, onChange, disabled, label }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-labelledby={id} className="inline-flex w-full rounded-md bg-slate-100 p-1 ring-1 ring-slate-200">
      <span id={id} className="sr-only">{label}</span>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          disabled={disabled}
          onClick={() => onChange(o.key)}
          className={cx(
            "flex-1 rounded px-3 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed",
            value === o.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Full-height panel sliding in from the right (full screen on phones).
 * `level` stacks drawers: 1 for the scenario, 2 for a recommendation inside it.
 */
export function Drawer({ open, title, subtitle, badge, onClose, footer, children, level = 1, wide = true }) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      // Only the top drawer reacts
      const drawers = document.querySelectorAll("[data-drawer]");
      if (drawers[drawers.length - 1]?.getAttribute("data-drawer") === String(level)) onClose?.();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, level]);

  if (!open) return null;
  return (
    <div data-drawer={level} className={cx("fixed inset-0 flex justify-end", level > 1 ? "z-[60]" : "z-50")}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 cursor-default bg-slate-900/40" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cx(
          "relative flex h-dvh w-full flex-col bg-slate-50 shadow-2xl",
          wide ? "sm:max-w-3xl" : "sm:max-w-2xl"
        )}
      >
        <header className="flex shrink-0 items-center gap-3 bg-brand-900 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white sm:px-5">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="truncate text-base font-semibold">{title}</h2>
            {subtitle && <p className="truncate text-xs text-brand-200">{subtitle}</p>}
          </div>
          {badge}
          <button type="button" onClick={onClose} className="-mr-2 p-2 text-2xl leading-none text-slate-300 hover:text-white" aria-label="Close">
            ×
          </button>
        </header>
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">{children}</div>
        {footer && (
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
