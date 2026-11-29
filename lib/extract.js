import { getPdf } from "./pdfStore";

// SSC CGL Tier-I: 4 sections x 25 = 100 questions. Isse kam mile to paper adhoora hai.
export const MIN_Q = 100;
export const PER_SECTION = 25;
export const SECTIONS = ["Reasoning", "General Awareness", "Quant", "English"];
export const WANT_PARTS = Math.min(6, Math.max(1, +process.env.NEXT_PUBLIC_ANALYZE_MAX_PARTS || 2));
export const MAX_PART_TRIES = 4; // ek part max itni bar Gemini ko jayega

const rowScore = (r) => (r[3] || "").length + (r[7] || []).filter(Boolean).length * 50;

// Rows jodo; same (section + qNo) ho to poora wala row rakho.
export function mergeRows(rows) {
  const seen = new Map();
  rows.forEach((row) => {
    const k = row[0] + "|" + row[1];
    const old = seen.get(k);
    if (!old || rowScore(row) > rowScore(old)) seen.set(k, row);
  });
  return [...seen.values()];
}
export const mergeParts = (results) =>
  mergeRows(Object.keys(results).sort((a, b) => a - b).flatMap((p) => results[p].q));

const ranges = (nums) => {
  const out = [];
  for (let i = 0; i < nums.length; ) {
    let j = i;
    while (nums[j + 1] === nums[j] + 1) j++;
    out.push(j > i ? `${nums[i]}-${nums[j]}` : `${nums[i]}`);
    i = j + 1;
  }
  return out.join(", ");
};

// Kaun se (section, question number) abhi tak nahi mile.
export function missingQuestions(rows) {
  const have = new Map(SECTIONS.map((s) => [s, new Set()]));
  rows.forEach((r) => have.get(r[0])?.add(r[1]));
  return SECTIONS.map((sec) => ({
    sec,
    nums: Array.from({ length: PER_SECTION }, (_, i) => i + 1).filter((n) => !have.get(sec).has(n)),
  })).filter((x) => x.nums.length);
}
export const missingText = (list) => list.map(({ sec, nums }) => `${sec} Q${ranges(nums)}`).join("; ");

// Kaun se parts dobara padhne hain: adhoora/khaali part, ya question-number ke gap ke paas wale parts.
export function weakParts(job, merged) {
  const weak = new Set();
  const ps = Object.keys(job.results).map(Number);
  ps.forEach((p) => { const r = job.results[p]; if (!r.skipped && (r.partial || r.q.length === 0)) weak.add(p); });
  const bySec = new Map();
  merged.forEach((r) => { if (!bySec.has(r[0])) bySec.set(r[0], new Set()); bySec.get(r[0]).add(r[1]); });
  bySec.forEach((nums, sec) => {
    const max = Math.max(...nums);
    for (let n = 1; n < max; n++)
      if (!nums.has(n))
        ps.forEach((p) => {
          const has = (x) => job.results[p].q.some((r) => r[0] === sec && r[1] === x);
          if (has(n - 1) || has(n + 1)) weak.add(p);
        });
  });
  return [...weak].filter((p) => (job.tries[p] || 0) < MAX_PART_TRIES);
}

// Redo plan: kaun se parts + (agar pata ho) kaunse questions missing hain, taaki Gemini sirf wahi dhoondhe.
export function planRedo(job, merged) {
  const missing = missingQuestions(merged);
  let parts = weakParts(job, merged);
  if (missing.length && !parts.length) {
    const all = Object.keys(job.results).map(Number).filter((p) => !job.results[p].skipped);
    parts = all.filter((p) => (job.tries[p] || 0) < MAX_PART_TRIES);
  }
  return { parts, hint: missing.length ? missingText(missing) : "", missing };
}

// Ek part ko server se padhwao. `hint` = sirf ye missing questions nikalo.
export async function fetchPartApi(file, part, parts, hint, signal) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("part", String(part));
  fd.append("parts", String(parts));
  if (hint) fd.append("missing", hint);
  const res = await fetch("/api/analyze", { method: "POST", body: fd, signal });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "Analysis failed");
    err.status = res.status;
    if (data.daily) err.fatal = true; // daily quota khatam: baar baar retry se kuch nahi hoga
    throw err;
  }
  return data;
}

// Save ho chuke adhoore paper ko theek karo: sirf missing questions dobara nikaalo aur jodo.
export async function fixPaper(paper, { signal, onProgress, rounds = 3 } = {}) {
  const blob = await getPdf(paper.id);
  if (!blob) throw new Error("Original PDF is not stored in this browser. Please re-upload the paper.");
  const file = new File([blob], "paper.pdf", { type: "application/pdf" });
  let q = paper.q;
  for (let round = 1; round <= rounds; round++) {
    const missing = missingQuestions(q);
    if (!missing.length) break;
    const hint = missingText(missing);
    onProgress?.({ round, rounds, hint, have: q.length });
    const res = await Promise.allSettled(Array.from({ length: WANT_PARTS }, (_, p) => fetchPartApi(file, p, WANT_PARTS, hint, signal)));
    const ok = res.filter((r) => r.status === "fulfilled").map((r) => r.value);
    if (!ok.length) {
      const e = res.map((r) => r.reason);
      throw e.find((x) => x.fatal) || e[0];
    }
    q = mergeRows([...q, ...ok.flatMap((d) => d.q)]);
  }
  return { q, missing: missingQuestions(q) };
}
