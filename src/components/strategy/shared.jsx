// src/components/strategy/shared.jsx
"use client";

import { Button, ConfirmButton } from "@/components/ui";

export const cx = (...c) => c.filter(Boolean).join(" ");

/** Black or white text, whichever reads better on the given background colour. */
export function textOn(hex) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  if (Number.isNaN(n)) return "#0f172a";
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.4 ? "#0f172a" : "#ffffff";
}

/** "Medium-High risk" → "Medium-High" for tight spaces. */
export const shortLabel = (label) => label.replace(/\s+risk$/i, "");

export function levelMap(levels) {
  return new Map(levels.map((l, i) => [l.key, { ...l, rank: i }]));
}

export function LevelChip({ level, short = false, className }) {
  if (!level) return null;
  return (
    <span
      className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold", className)}
      style={{ backgroundColor: level.color, color: textOn(level.color) }}
    >
      {short ? shortLabel(level.label) : level.label}
    </span>
  );
}

export function Pencil() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true">
      <path
        fill="currentColor"
        d="M13.6 2.6a2 2 0 0 1 2.8 0l1 1a2 2 0 0 1 0 2.8l-9.5 9.5a1 1 0 0 1-.46.26l-3.75 1a.75.75 0 0 1-.92-.92l1-3.75a1 1 0 0 1 .26-.46l9.57-9.43Z"
      />
    </svg>
  );
}

/**
 * Header actions for a section: Edit (view mode) or Cancel / Save (edit mode).
 * Read-only viewers see nothing.
 */
export function EditActions({ canEdit, editing, saving, dirty, onEdit, onCancel, onSave, onReset, editLabel = "Edit" }) {
  if (!canEdit) return null;
  if (!editing) {
    return (
      <Button variant="secondary" size="sm" onClick={onEdit}>
        <Pencil /> {editLabel}
      </Button>
    );
  }
  return (
    <>
      {onReset && (
        <ConfirmButton variant="ghost" size="sm" confirmLabel="Click again to reset" onConfirm={onReset} disabled={saving}>
          Reset to defaults
        </ConfirmButton>
      )}
      <Button variant="secondary" size="sm" onClick={onCancel} disabled={saving}>
        Cancel
      </Button>
      <Button size="sm" onClick={onSave} loading={saving} disabled={!dirty}>
        Save changes
      </Button>
    </>
  );
}

export const textareaClass =
  "block w-full resize-y rounded-md border-0 bg-white px-3 py-2 text-base text-slate-900 ring-1 ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 focus:outline-none sm:text-sm";
