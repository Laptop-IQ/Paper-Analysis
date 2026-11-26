import { toRows } from "./analysis";

// Builds a CSV in the quiz-template format (opens in Excel) and downloads it.
const HEAD = ["Type", "Question", "Option A", "Option B", "Option C", "Option D", "Answer", "Marks", "Negative", "Topic", "Explanation"];
const SUBJECT = {
  Reasoning: "General Intelligence & Reasoning",
  "General Awareness": "General Awareness",
  Quant: "Quantitative Aptitude",
  English: "English Comprehension",
};
const cell = (v) => `"${String(v ?? "").replace(/\r?\n/g, "\n").replace(/"/g, '""')}"`;

export function downloadQuizCsv(paper) {
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem("explainCache") || "{}"); } catch {}

  const rows = toRows(paper).map((r) => {
    const id = `${r.pid}|${r.section}|${r.no}`;
    const opts = [...(r.options || []), "", "", "", ""].slice(0, 4);
    return [
      "MCQ", r.text, ...opts,
      "ABCD"[r.correct - 1] || "",
      paper.marks.right, paper.marks.wrong || "",
      SUBJECT[r.section] || r.section,
      cache[`${id}|en`] || cache[`${id}|hi`] || "",
    ];
  });

  const csv = "\uFEFF" + [HEAD, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(paper.title || "paper").replace(/[^\w\-]+/g, "_")}-quiz.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
