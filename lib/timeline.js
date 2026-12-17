// Chronological ("time ke hisaab se") ordering for history questions.
// Years are stored per question in localStorage ("qTimeline"), separate from the paper data,
// so old papers, new uploads and static papers all share one timeline.
const KEY = "qTimeline";

export const tkey = (r) => `${r.pid}|${r.section}|${r.no}`;
// Questions whose topic is History (Ancient / Medieval / Modern / Freedom Movement / World).
export const isHistoryRow = (r) => /history|freedom/i.test(`${r.topic} ${r.concept || ""}`);

export const loadTimeline = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; }
};
const save = (tl) => { try { localStorage.setItem(KEY, JSON.stringify(tl)); } catch {} };

// Oldest event first (year, then month); undated last. Questions on the same event stay together.
export function sortByTime(rows, tl) {
  const rank = (r) => ERA_ORDER.indexOf(eraOf(r, tl)); // period first, so each period stays together
  return rows
    .map((r, i) => [r, i, rank(r)])
    .sort(([a, i, ra], [b, j, rb]) => {
      if (ra !== rb) return ra - rb;
      const ta = tl[tkey(a)] || {}, tb = tl[tkey(b)] || {};
      if (ta.y == null || tb.y == null) return i - j;
      return ta.y - tb.y || (ta.m || 0) - (tb.m || 0) || (ta.e || "").toLowerCase().localeCompare((tb.e || "").toLowerCase()) || i - j;
    })
    .map(([r]) => r);
}

export const medianYear = (rows, tl) => {
  const ys = rows.map((r) => tl[tkey(r)]?.y).filter((v) => v != null).sort((a, b) => a - b);
  return ys.length ? ys[Math.floor(ys.length / 2)] : null;
};

// Dates for every row not yet in the timeline. Sends 20 at a time and saves after each batch.
// `known` event labels from older papers are sent too, so the same event gets the same label.
// Shared with the background sync so pages can show its state.
export const syncState = { error: "" };

let chain = Promise.resolve();
export function fillTimeline(rows, opts = {}) {
  // One run at a time. A queued run re-checks storage first, so nothing is asked twice.
  const run = chain.then(() => doFill(rows, opts));
  chain = run.catch(() => {});
  return run;
}

async function doFill(rows, { onProgress, signal } = {}) {
  let tl = loadTimeline();
  const todo = rows.filter((r) => !(tkey(r) in tl));
  let done = 0;
  for (let i = 0; i < todo.length; i += 20) {
    const batch = todo.slice(i, i + 20);
    const known = [...new Set(Object.values(tl).map((v) => v.e).filter(Boolean))].slice(-100);
    const res = await fetch("/api/timeline", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        known,
        items: batch.map((r) => ({ id: tkey(r), text: r.text, options: r.options || [], answer: r.ans })),
      }),
      signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || "Could not arrange by time."), { daily: !!data.daily });
    tl = { ...loadTimeline() };
    batch.forEach((r) => { tl[tkey(r)] = data.items[tkey(r)] || { y: null, m: 0, e: "", a: false }; });
    save(tl);
    window.dispatchEvent(new Event("timeline-changed"));
    done += batch.length;
    onProgress?.({ done, total: todo.length, tl });
  }
  return tl;
}

// Questions about the same event share one key, so they are shown together.
export const eventKey = (t) => (t?.y == null ? "~none" : (t.e || "").trim().toLowerCase() || `~${t.y}`);

// Named periods in the order they happened. Questions are filtered by these (no years shown).
const ERAS = [
  [-Infinity, -1500, "Prehistoric & Indus Valley"],
  [-1500, -600, "Vedic Age"],
  [-600, -185, "Mahajanapadas & Mauryas"],
  [-185, 550, "Post-Mauryan & Gupta"],
  [550, 1206, "Early Medieval"],
  [1206, 1526, "Delhi Sultanate"],
  [1526, 1707, "Mughal Empire"],
  [1707, 1757, "Later Mughals & Marathas"],
  [1757, 1857, "Company Rule"],
  [1857, 1885, "After the Revolt of 1857"],
  [1885, 1905, "Rise of Nationalism"],
  [1905, 1919, "Swadeshi to Home Rule"],
  [1919, 1947, "Gandhian Era"],
  [1947, Infinity, "Independent India"],
];
export const WORLD = "World History", NODATE = "Not dated";
export const ERA_ORDER = [...ERAS.map((e) => e[2]), WORLD, NODATE];
export function eraOf(r, tl) {
  const y = tl[tkey(r)]?.y;
  if (/world/i.test(r.concept || "")) return WORLD;
  if (y == null) return NODATE;
  return ERAS.find(([a, b]) => y >= a && y < b)?.[2] || ERAS[ERAS.length - 1][2];
}
