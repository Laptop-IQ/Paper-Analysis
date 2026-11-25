export const STATUS = {
  correct: { label: "Correct", chip: "bg-emerald-100 text-emerald-800", bar: "border-emerald-500" },
  wrong: { label: "Wrong", chip: "bg-rose-100 text-rose-800", bar: "border-rose-500" },
  skipped: { label: "Skipped", chip: "bg-amber-100 text-amber-800", bar: "border-amber-500" },
};

export const toRows = (paper) =>
  paper.q.map(([section, no, topic, text, chosen, correct, ans, options, page]) => ({
    section, no, topic, text, chosen, correct, ans, page: page || null, options: options || null,
    needsPdf: !!options && (options.some((o) => !o) || /\s{3,}|image me hai/.test(text)),
    st: chosen === 0 ? "skipped" : chosen === correct ? "correct" : "wrong",
  }));

export const tally = (rows, m) => {
  const c = rows.filter((r) => r.st === "correct").length;
  const w = rows.filter((r) => r.st === "wrong").length;
  const s = rows.filter((r) => r.st === "skipped").length;
  return { total: rows.length, c, w, s, score: c * m.right - w * m.wrong };
};

export const qHref = (paper, extra = {}) => {
  const p = new URLSearchParams({ paper, ...extra });
  return `/questions?${p.toString()}`;
};
