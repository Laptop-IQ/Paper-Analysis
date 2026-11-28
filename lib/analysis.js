export const STATUS = {
  correct: {
    label: "Correct",
    chip: "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20",
    bar: "border-emerald-600",
  },
  wrong: {
    label: "Wrong",
    chip: "bg-rose-50 text-rose-800 ring-1 ring-inset ring-rose-600/20",
    bar: "border-rose-600",
  },
  skipped: {
    label: "Skipped",
    chip: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/25",
    bar: "border-amber-500",
  },
};

export const toRows = (paper) =>
  paper.q.map(
    ([
      section,
      no,
      topic,
      text,
      chosen,
      correct,
      ans,
      options,
      page,
      concept,
    ]) => ({
      pid: paper.id,
      ptitle: paper.title,
      section,
      no,
      topic,
      concept: concept || "",
      text,
      chosen,
      correct,
      ans,
      page: page || null,
      options: options || null,
      needsPdf:
        !!options &&
        (options.some((o) => !o) ||
          /\s{3,}|full question is an image/.test(text)),
      st: chosen === 0 ? "skipped" : chosen === correct ? "correct" : "wrong",
    }),
  );

export const tally = (rows, m) => {
  const c = rows.filter((r) => r.st === "correct").length;
  const w = rows.filter((r) => r.st === "wrong").length;
  const s = rows.filter((r) => r.st === "skipped").length;
  return { total: rows.length, c, w, s, score: c * m.right - w * m.wrong };
};

export const qHref = (paper, extra = {}) => {
  const p = new URLSearchParams({ paper });
  Object.entries(extra).forEach(([k, v]) => v && p.set(k, v));
  return `/questions?${p.toString()}`;
};

// Combines all papers into section-wise and topic-wise totals.
export function aggregate(papers) {
  const sections = {},
    topics = {};
  const perPaper = papers.map((paper) => {
    const rows = toRows(paper);
    return {
      paper,
      rows,
      ...tally(rows, paper.marks),
      max: rows.length * paper.marks.right,
    };
  });
  perPaper.forEach(({ paper, rows }) =>
    rows.forEach((r) => {
      const m = paper.marks;
      const s = (sections[r.section] ||= {
        name: r.section,
        total: 0,
        c: 0,
        w: 0,
        s: 0,
        lost: 0,
        score: 0,
      });
      const t = (topics[r.section + "|" + r.topic] ||= {
        section: r.section,
        topic: r.topic,
        total: 0,
        c: 0,
        w: 0,
        s: 0,
        lost: 0,
        score: 0,
      });
      for (const x of [s, t]) {
        x.total++;
        x[r.st === "correct" ? "c" : r.st === "wrong" ? "w" : "s"]++;
        x.lost +=
          r.st === "correct" ? 0 : m.right + (r.st === "wrong" ? m.wrong : 0);
        x.score +=
          r.st === "correct" ? m.right : r.st === "wrong" ? -m.wrong : 0;
      }
    }),
  );
  return {
    perPaper,
    sections: Object.values(sections),
    topics: Object.values(topics),
  };
}
