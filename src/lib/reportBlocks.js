// src/lib/reportBlocks.js
// Report elements: labels, chapter numbering and simple text formatting.

export const BLOCK_LABELS = {
  chapter: "Chapter",
  text: "Plain text",
  riskMatrix: "Risk matrix",
  riskCatalog: "Risk catalog",
  recommendations: "Recommendations table",
  incidents: "Incidents table",
  bia: "Business impact table",
  chart: "Chart",
};

export const CHART_LABELS = {
  recommendationsNpv: "Recommendations: NPV by risk level",
  lossForecast: "Expected risk transfer cost",
  lossHistory: "Loss history",
  scenariosByExposure: "Expected annual loss by exposure",
};

export const ADDABLE = [
  { type: "chapter", level: 1, title: "New chapter" },
  { type: "text", text: "" },
  { type: "riskMatrix" },
  { type: "riskCatalog" },
  { type: "recommendations", options: { status: "all" } },
  { type: "incidents", options: { type: "all" } },
  { type: "bia" },
  { type: "chart", options: { chart: "recommendationsNpv" } },
];

let tempId = 0;
export function newBlock(proto) {
  tempId += 1;
  return { id: `new-${Date.now()}-${tempId}`, level: 1, title: "", text: "", options: {}, pageBreakBefore: false, ...structuredClone(proto) };
}

/** "1.", "1.1.", "2." … for chapters, in document order. */
export function chapterNumbers(blocks) {
  const counters = [0, 0, 0];
  const numbers = new Map();
  for (const b of blocks) {
    if (b.type !== "chapter") continue;
    const level = Math.min(3, Math.max(1, b.level || 1));
    counters[level - 1] += 1;
    for (let i = level; i < 3; i++) counters[i] = 0;
    numbers.set(b.id, `${counters.slice(0, level).join(".")}.`);
  }
  return numbers;
}

/** Splits text into paragraphs and bullet lists. */
export function parseText(text) {
  const parts = [];
  for (const chunk of String(text ?? "").split(/\n\s*\n/)) {
    const lines = chunk.split("\n").filter((l) => l.trim() !== "");
    if (!lines.length) continue;
    let para = [];
    let list = [];
    const flush = () => {
      if (para.length) parts.push({ kind: "p", lines: para });
      if (list.length) parts.push({ kind: "ul", items: list });
      para = [];
      list = [];
    };
    for (const line of lines) {
      const bullet = line.match(/^\s*[-•*]\s+(.*)$/);
      if (bullet) {
        if (para.length) flush();
        list.push(bullet[1]);
      } else {
        if (list.length) flush();
        para.push(line);
      }
    }
    flush();
  }
  return parts;
}

/** Only the fields the API stores. */
export function blocksPayload(blocks) {
  return blocks.map(({ type, level, title, text, options, pageBreakBefore }) => ({
    type,
    level,
    title,
    text,
    options: Object.fromEntries(Object.entries(options ?? {}).filter(([, v]) => v != null && v !== "")),
    pageBreakBefore: Boolean(pageBreakBefore),
  }));
}
