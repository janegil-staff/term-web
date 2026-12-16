// src/components/company/LocationPicker.jsx
"use client";

import { Select } from "@/components/ui";
import { cx } from "@/components/assessment/fields";
import { locationIdsFor } from "@/lib/locations";

/**
 * Pick the locations something applies to. Nothing chosen = all locations.
 * Whole business units, geo zones and projects can be added at once.
 */
export function LocationPicker({ value = [], structure, onChange, disabled, allLabel = "All locations" }) {
  const chosen = new Set(value);
  const { locations, businessUnits, geoZones, projects } = structure;

  const addGroup = (raw) => {
    if (!raw) return;
    const [mode, id] = raw.split(":");
    const ids = mode === "location" ? [id] : [...(locationIdsFor({ mode, id }, structure) ?? [])];
    onChange([...new Set([...value, ...ids])]);
  };

  if (!locations.length) {
    return (
      <p className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-500 ring-1 ring-slate-200">
        No locations yet — add them under Company.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-md bg-white px-2 py-1.5 ring-1 ring-slate-300">
        {value.length === 0 && <span className="px-1 text-sm text-slate-500">{allLabel}</span>}
        {value.map((id) => {
          const l = locations.find((x) => x.id === id);
          return (
            <span key={id} className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-0.5 pr-1 pl-2.5 text-sm text-brand-900 ring-1 ring-brand-100">
              {l?.name ?? "Unknown"}
              {!disabled && (
                <button type="button" aria-label={`Remove ${l?.name}`} onClick={() => onChange(value.filter((x) => x !== id))}
                  className="rounded-full px-1.5 text-brand-700 hover:bg-brand-100">×</button>
              )}
            </span>
          );
        })}
      </div>
      {!disabled && (
        <div className="flex flex-wrap gap-2">
          <Select value="" onChange={(e) => addGroup(e.target.value)} aria-label="Add locations" className="min-w-0 flex-1">
            <option value="">+ Add location…</option>
            <optgroup label="Locations">
              {locations.filter((l) => !chosen.has(l.id)).map((l) => <option key={l.id} value={`location:${l.id}`}>{l.name}</option>)}
            </optgroup>
            {businessUnits.length > 0 && (
              <optgroup label="All locations in business unit">
                {businessUnits.map((b) => <option key={b.id} value={`businessUnit:${b.id}`}>{b.name}</option>)}
              </optgroup>
            )}
            {geoZones.length > 0 && (
              <optgroup label="All locations in geo zone">
                {geoZones.map((g) => <option key={g.id} value={`geoZone:${g.id}`}>{g.name}</option>)}
              </optgroup>
            )}
            {projects.length > 0 && (
              <optgroup label="All locations in project">
                {projects.map((p) => <option key={p.id} value={`project:${p.id}`}>{p.name}</option>)}
              </optgroup>
            )}
          </Select>
          {value.length > 0 && (
            <button type="button" onClick={() => onChange([])} className={cx("px-2 text-sm text-brand-600 hover:underline")}>
              Use all locations
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Filter control: one location, business unit, geo zone or project, plus "exclusively". */
export function LocationFilter({ value, structure, onChange }) {
  const { locations, businessUnits, geoZones, projects } = structure;
  if (!locations.length) return null;
  const selected = value?.id ? `${value.mode}:${value.id}` : "";
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Select
        value={selected}
        onChange={(e) => {
          const [mode, id] = e.target.value.split(":");
          onChange(id ? { mode, id, exclusively: value?.exclusively ?? false } : null);
        }}
        aria-label="Location"
        className="min-w-0 flex-1"
      >
        <option value="">All locations</option>
        <optgroup label="Location">{locations.map((l) => <option key={l.id} value={`location:${l.id}`}>{l.name}</option>)}</optgroup>
        {businessUnits.length > 0 && <optgroup label="Business unit">{businessUnits.map((b) => <option key={b.id} value={`businessUnit:${b.id}`}>{b.name}</option>)}</optgroup>}
        {geoZones.length > 0 && <optgroup label="Geo zone">{geoZones.map((g) => <option key={g.id} value={`geoZone:${g.id}`}>{g.name}</option>)}</optgroup>}
        {projects.length > 0 && <optgroup label="Project">{projects.map((p) => <option key={p.id} value={`project:${p.id}`}>{p.name}</option>)}</optgroup>}
      </Select>
      {value?.id && (
        <label className="flex shrink-0 items-center gap-1.5 text-xs text-slate-600" title="Only items limited to these locations, not those for all locations">
          <input type="checkbox" checked={Boolean(value.exclusively)} onChange={(e) => onChange({ ...value, exclusively: e.target.checked })} className="size-4 accent-brand-600" />
          Exclusively
        </label>
      )}
    </div>
  );
}
