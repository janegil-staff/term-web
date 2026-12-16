// src/components/reporting/ReportEditor.jsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, ConfirmButton, Input, Select } from "@/components/ui";
import { cx, textareaClass } from "@/components/assessment/fields";
import { api } from "@/lib/api";
import { INCIDENT_TYPES, RECOMMENDATION_STATUSES } from "@/lib/assessmentOptions";
import { ADDABLE, BLOCK_LABELS, CHART_LABELS, blocksPayload, chapterNumbers, newBlock } from "@/lib/reportBlocks";
import { ReportDocument } from "./ReportDocument";
import { useReportData } from "./useReportData";

const payloadOf = (r) => JSON.stringify({ title: r.title, subtitle: r.subtitle, owner: r.owner, blocks: blocksPayload(r.blocks) });

function blockName(b, number) {
  if (b.type === "chapter") return `${number} ${b.title || "Untitled chapter"}`;
  if (b.type === "text") return b.text.trim().split("\n")[0]?.slice(0, 60) || "Empty text";
  if (b.type === "chart") return CHART_LABELS[b.options?.chart] ?? "Chart";
  return BLOCK_LABELS[b.type];
}

/** Fields for the selected block. */
function BlockFields({ block, strategy, onChange }) {
  const o = block.options ?? {};
  const setOpt = (patch) => onChange({ options: { ...o, ...patch } });
  switch (block.type) {
    case "chapter":
      return (
        <div className="grid gap-2 sm:grid-cols-[1fr_9rem]">
          <Input value={block.title} maxLength={300} onChange={(e) => onChange({ title: e.target.value })} placeholder="Chapter title" autoFocus aria-label="Chapter title" />
          <Select value={block.level} onChange={(e) => onChange({ level: Number(e.target.value) })} aria-label="Chapter level">
            <option value={1}>Chapter</option>
            <option value={2}>Sub-chapter</option>
            <option value={3}>Section</option>
          </Select>
        </div>
      );
    case "text":
      return (
        <div>
          <textarea rows={Math.min(16, Math.max(4, block.text.split("\n").length + 1))} maxLength={20000} value={block.text}
            onChange={(e) => onChange({ text: e.target.value })} className={textareaClass} autoFocus aria-label="Text" />
          <p className="mt-1 text-xs text-slate-500">A blank line starts a new paragraph. Lines starting with &ldquo;- &rdquo; become bullet points.</p>
        </div>
      );
    case "riskCatalog":
      return (
        <div className="grid gap-2 sm:grid-cols-2">
          <Select value={o.exposure ?? ""} onChange={(e) => setOpt({ exposure: e.target.value || null })} aria-label="Risk exposure">
            <option value="">All risk exposures</option>
            {strategy.exposures.map((e) => <option key={e.key} value={e.key}>{e.name}</option>)}
          </Select>
          <Select value={o.minLevel ?? ""} onChange={(e) => setOpt({ minLevel: e.target.value || null })} aria-label="Minimum risk level">
            <option value="">All risk levels</option>
            {[...strategy.riskLevels].reverse().map((l) => <option key={l.key} value={l.key}>{l.label} and higher</option>)}
          </Select>
        </div>
      );
    case "recommendations":
      return (
        <Select value={o.status ?? "all"} onChange={(e) => setOpt({ status: e.target.value })} aria-label="Status">
          <option value="all">All recommendations</option>
          {RECOMMENDATION_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label} only</option>)}
        </Select>
      );
    case "incidents":
      return (
        <Select value={o.type ?? "all"} onChange={(e) => setOpt({ type: e.target.value })} aria-label="Incident type">
          <option value="all">All incidents</option>
          {INCIDENT_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}s only</option>)}
        </Select>
      );
    case "chart":
      return (
        <Select value={o.chart ?? "recommendationsNpv"} onChange={(e) => setOpt({ chart: e.target.value })} aria-label="Chart">
          {Object.entries(CHART_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select>
      );
    default:
      return <p className="text-xs text-slate-500">Filled in with live data when the report is shown or printed.</p>;
  }
}

function AddElement({ onAdd, label = "+ Add element" }) {
  return (
    <Select
      value=""
      onChange={(e) => {
        const proto = ADDABLE[Number(e.target.value)];
        if (proto) onAdd(proto);
      }}
      aria-label="Add element"
      className="text-sm"
    >
      <option value="">{label}</option>
      {ADDABLE.map((p, i) => (
        <option key={i} value={i}>{p.type === "chart" ? "Chart" : BLOCK_LABELS[p.type]}</option>
      ))}
    </Select>
  );
}

export function ReportEditor({ reportId, user, initialCompany }) {
  const router = useRouter();
  const superadmin = user.role === "superadmin";
  const query = superadmin && initialCompany ? `?company=${encodeURIComponent(initialCompany)}` : "";
  const { data, error: dataError } = useReportData(query);
  const [loaded, setLoaded] = useState(null); // { report, people, canEdit }
  const [draft, setDraft] = useState(null);
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showOutline, setShowOutline] = useState(false);

  useEffect(() => {
    api(`/api/reports/${reportId}${query}`)
      .then((res) => {
        setLoaded(res);
        setDraft(res.report);
      })
      .catch((e) => setError(e.message));
  }, [reportId, query]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  const dirty = loaded && draft && payloadOf(draft) !== payloadOf(loaded.report);
  const canEdit = Boolean(loaded?.canEdit);
  const numbers = useMemo(() => (draft ? chapterNumbers(draft.blocks) : new Map()), [draft]);

  // Warn before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const setBlocks = (fn) => setDraft((d) => ({ ...d, blocks: fn(d.blocks) }));
  const updateBlock = (id, patch) => setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  const moveBlock = (id, dir) =>
    setBlocks((bs) => {
      const i = bs.findIndex((b) => b.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= bs.length) return bs;
      const next = [...bs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const removeBlock = (id) => {
    setBlocks((bs) => bs.filter((b) => b.id !== id));
    setSelected(null);
  };
  const addBlock = (proto, afterId = selected) => {
    const block = newBlock(proto);
    setBlocks((bs) => {
      const i = afterId ? bs.findIndex((b) => b.id === afterId) : bs.length - 1;
      return [...bs.slice(0, i + 1), block, ...bs.slice(i + 1)];
    });
    setSelected(block.id);
    requestAnimationFrame(() => document.getElementById(`block-${block.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };

  const save = useCallback(async () => {
    setSaving(true);
    setError("");
    try {
      const res = await api(`/api/reports/${reportId}${query}`, { method: "PUT", body: JSON.parse(payloadOf(draft)) });
      setLoaded((l) => ({ ...l, report: res.report }));
      setDraft(res.report);
      setSelected((sel) => {
        // Unsaved blocks got new ids from the server; keep the same position selected
        const index = draft.blocks.findIndex((b) => b.id === sel);
        return index >= 0 ? res.report.blocks[index]?.id ?? null : null;
      });
      setNotice("Report saved");
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setSaving(false);
    }
  }, [draft, reportId, query]);

  // Ctrl/Cmd + S saves
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        if (dirty && canEdit) save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dirty, canEdit, save]);

  const openPrint = async () => {
    if (dirty && canEdit && !(await save())) return;
    window.open(`/print/reports/${reportId}${query}`, "_blank", "noopener");
  };

  const duplicate = async () => {
    try {
      const { report } = await api(`/api/reports/${reportId}/duplicate${query}`, { method: "POST" });
      router.push(`/reporting/${report.id}${query}`);
    } catch (e) {
      setError(e.message);
    }
  };

  const remove = async () => {
    try {
      await api(`/api/reports/${reportId}${query}`, { method: "DELETE" });
      router.push(`/reporting${query}`);
    } catch (e) {
      setError(e.message);
    }
  };

  if (error && !draft) return <Alert>{error}</Alert>;
  if (dataError) return <Alert>{dataError}</Alert>;
  if (!draft || !data) {
    return (
      <div className="animate-pulse space-y-4" aria-hidden="true">
        <div className="h-14 rounded-lg bg-slate-200" />
        <div className="grid gap-4 lg:grid-cols-[18rem_1fr]"><div className="h-96 rounded-lg bg-slate-200" /><div className="h-[40rem] rounded-lg bg-slate-200" /></div>
      </div>
    );
  }

  const outline = (
    <nav aria-label="Report outline" className="space-y-1">
      {draft.blocks.map((b) => (
        <button
          key={b.id}
          type="button"
          onClick={() => {
            setSelected(b.id);
            setShowOutline(false);
            document.getElementById(`block-${b.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
          }}
          className={cx(
            "block w-full truncate rounded px-2 py-1 text-left text-sm",
            b.type === "chapter" ? "font-medium text-slate-900" : "text-slate-500",
            b.type === "chapter" && b.level === 2 && "pl-5",
            b.type === "chapter" && b.level === 3 && "pl-8",
            b.type !== "chapter" && "pl-8 text-xs",
            selected === b.id ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200" : "hover:bg-slate-100"
          )}
        >
          {blockName(b, numbers.get(b.id))}
        </button>
      ))}
      {draft.blocks.length === 0 && <p className="px-2 py-4 text-sm text-slate-500">No elements yet.</p>}
    </nav>
  );

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="sticky top-[3.5rem] z-30 -mx-4 flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-100/95 px-4 py-2 backdrop-blur sm:top-[3.75rem] lg:top-[6.25rem]">
        <Link href={`/reporting${query}`} className="text-sm font-medium text-brand-600 hover:underline">← Reports</Link>
        <span className="font-mono text-xs text-slate-500">{draft.refLabel}</span>
        <span className={cx("text-xs", dirty ? "text-amber-700" : "text-slate-500")}>{dirty ? "Unsaved changes" : "All changes saved"}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" className="lg:hidden" onClick={() => setShowOutline((v) => !v)} aria-expanded={showOutline}>Outline</Button>
          {canEdit && <Button variant="ghost" size="sm" onClick={duplicate} disabled={dirty}>Duplicate</Button>}
          {loaded.report.canDelete && (
            <ConfirmButton variant="ghost" size="sm" confirmLabel="Click again to delete" onConfirm={remove}>Delete</ConfirmButton>
          )}
          <Button variant="secondary" size="sm" onClick={openPrint}>Print / PDF</Button>
          {canEdit && <Button size="sm" onClick={save} loading={saving} disabled={!dirty}>Save</Button>}
        </div>
      </div>

      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        {/* Side panel: details + outline */}
        <aside className={cx("space-y-4 lg:block", showOutline ? "block" : "hidden")}>
          <div className="space-y-3 rounded-lg bg-white p-4 shadow-sm ring-1 ring-slate-200 lg:sticky lg:top-[9.5rem]">
            <fieldset disabled={!canEdit} className="space-y-2">
              <Input value={draft.title} maxLength={200} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} aria-label="Report title" className="font-semibold" />
              <Input value={draft.subtitle} maxLength={300} onChange={(e) => setDraft((d) => ({ ...d, subtitle: e.target.value }))} placeholder="Subtitle" aria-label="Subtitle" />
              <Select value={draft.owner ?? ""} onChange={(e) => setDraft((d) => ({ ...d, owner: e.target.value || null }))} aria-label="Owner">
                <option value="">No owner</option>
                {loaded.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </fieldset>
            <div className="border-t border-slate-200 pt-3">
              <div className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Outline</div>
              <div className="max-h-[50vh] overflow-y-auto">{outline}</div>
            </div>
            {canEdit && <AddElement onAdd={(p) => addBlock(p, selected ?? draft.blocks.at(-1)?.id)} label={selected ? "+ Add after selected…" : "+ Add at the end…"} />}
          </div>
        </aside>

        {/* The document, editable in place */}
        <div className="overflow-hidden rounded-lg shadow-sm ring-1 ring-slate-200">
          <ReportDocument
            report={draft}
            data={data}
            companyName={superadmin ? null : user.company?.name}
            renderBlock={(b, content) => {
              const isSel = selected === b.id;
              return (
                <div
                  id={`block-${b.id}`}
                  onClick={() => setSelected(b.id)}
                  className={cx(
                    "group relative -mx-3 scroll-mt-48 rounded-md px-3",
                    canEdit && "cursor-pointer",
                    isSel ? "bg-brand-50/40 ring-2 ring-brand-400" : canEdit && "hover:bg-slate-50 hover:ring-1 hover:ring-slate-200",
                    b.pageBreakBefore && "border-t-2 border-dashed border-slate-300 pt-2"
                  )}
                >
                  {b.pageBreakBefore && <span className="absolute -top-2.5 right-2 bg-white px-1 text-[10px] text-slate-400 uppercase">Page break</span>}
                  {isSel && canEdit && (
                    <div className="my-2 space-y-2 rounded-md bg-white p-3 shadow-sm ring-1 ring-slate-200" onClick={(e) => e.stopPropagation()}>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{BLOCK_LABELS[b.type]}</span>
                        <div className="ml-auto flex flex-wrap items-center gap-1">
                          <label className="mr-2 flex items-center gap-1.5 text-xs text-slate-600">
                            <input type="checkbox" checked={b.pageBreakBefore} onChange={(e) => updateBlock(b.id, { pageBreakBefore: e.target.checked })} className="size-4 accent-brand-600" />
                            Page break before
                          </label>
                          <Button size="sm" variant="ghost" aria-label="Move up" onClick={() => moveBlock(b.id, -1)}>↑</Button>
                          <Button size="sm" variant="ghost" aria-label="Move down" onClick={() => moveBlock(b.id, 1)}>↓</Button>
                          <Button size="sm" variant="ghost" className="text-red-600" onClick={() => removeBlock(b.id)}>Remove</Button>
                        </div>
                      </div>
                      <BlockFields block={b} strategy={data.strategy} onChange={(patch) => updateBlock(b.id, patch)} />
                      <div className="flex justify-end">
                        <div className="w-full sm:w-56"><AddElement onAdd={(p) => addBlock(p, b.id)} label="+ Add below…" /></div>
                      </div>
                    </div>
                  )}
                  {content}
                </div>
              );
            }}
          />
          {canEdit && draft.blocks.length === 0 && (
            <div className="bg-white px-12 pb-12">
              <AddElement onAdd={(p) => addBlock(p, null)} label="+ Add the first element…" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
