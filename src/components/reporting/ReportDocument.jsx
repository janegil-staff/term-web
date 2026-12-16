// src/components/reporting/ReportDocument.jsx
"use client";

import { useMemo } from "react";
import { levelMap } from "@/components/strategy/shared";
import { formatDate } from "@/lib/format";
import { chapterNumbers, parseText } from "@/lib/reportBlocks";
import { LiveBlock } from "./LiveBlock";

export function TextBlock({ text }) {
  const parts = parseText(text);
  if (!parts.length) return <p className="text-sm italic text-slate-400 print:hidden">Empty text</p>;
  return parts.map((p, i) =>
    p.kind === "ul" ? (
      <ul key={i} className="my-2 list-disc space-y-0.5 pl-6">{p.items.map((it, j) => <li key={j}>{it}</li>)}</ul>
    ) : (
      <p key={i} className="my-2">{p.lines.map((l, j) => <span key={j}>{j > 0 && <br />}{l}</span>)}</p>
    )
  );
}

const headingClass = {
  1: "mt-8 mb-3 text-xl font-bold text-slate-900",
  2: "mt-5 mb-2 text-base font-bold text-slate-900",
  3: "mt-4 mb-1.5 text-sm font-bold text-slate-900",
};

/**
 * The report as a document. `renderBlock` lets the editor wrap blocks with its own controls;
 * by default blocks are shown as they print.
 */
export function ReportDocument({ report, data, companyName, renderBlock }) {
  const levels = useMemo(() => levelMap(data.strategy.riskLevels), [data.strategy.riskLevels]);
  const numbers = chapterNumbers(report.blocks);

  const content = (b) => {
    if (b.type === "chapter") {
      const Tag = `h${Math.min(4, (b.level || 1) + 1)}`;
      return <Tag className={headingClass[b.level || 1]}>{numbers.get(b.id)} {b.title || "Untitled chapter"}</Tag>;
    }
    if (b.type === "text") return <div className="text-[15px] leading-relaxed text-slate-800 print:text-[12pt]"><TextBlock text={b.text} /></div>;
    return <div className="my-3"><LiveBlock block={b} data={data} levels={levels} /></div>;
  };

  return (
    <article className="report-document mx-auto max-w-[52rem] bg-white px-6 py-10 text-slate-900 sm:px-12 print:max-w-none print:p-0">
      <header className="mb-10 border-b border-slate-200 pb-8 text-center print:mb-0 print:flex print:min-h-[90vh] print:flex-col print:justify-center print:border-0">
        {companyName && <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase">{companyName}</p>}
        <h1 className="mt-2 text-3xl font-bold text-slate-900 print:text-4xl">{report.title}</h1>
        {report.subtitle && <p className="mt-2 text-lg italic text-slate-600">{report.subtitle}</p>}
        <p className="mt-4 text-xs text-slate-500">{report.refLabel} · {formatDate(report.updatedAt ?? new Date())}</p>
      </header>

      {report.blocks.map((b, i) => (
        <section key={b.id} className={b.pageBreakBefore || (i === 0) ? "print:break-before-page" : ""}>
          {renderBlock ? renderBlock(b, content(b), numbers.get(b.id)) : content(b)}
        </section>
      ))}
    </article>
  );
}
