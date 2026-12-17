import { askGemini } from "../../../lib/gemini";
export const maxDuration = 120;

const PROMPT = (items, known) => `You are an expert SSC history teacher. For each question below, find the HISTORICAL TIME that the question is about, so a student can study all questions in the order the events actually happened (oldest event first). The year is only used internally for sorting; it is not shown to the student.

Rules:
- "year" = the year of the main event / person's key work / ruler's reign start / movement that the question is about (what the answer concerns). Integer. Use a negative number for BCE (e.g. -322 for 322 BCE).
- "month" = month number 1-12 of the event if you know it (it helps order events inside the same year), else null.
- If only a period is known, give a sensible approximate year (e.g. Gupta Empire founded -> 320, Harappan civilisation -> -2600) and set "approx": true.
- If the question is not tied to any specific time (pure definition, geography-like, not historical), use "year": null.
- "event" = a SHORT canonical label of 2-6 words in English (e.g. "Revolt of 1857", "Chicago Parliament of Religions", "Battle of Plassey"). If the SAME event appears in the already-known labels list below, reuse that label EXACTLY so repeated questions group together.
- Do not invent facts. If unsure, use your best estimate and set "approx": true.

Already-known event labels (reuse the exact wording when the event is the same):
${known.length ? known.map((k) => `- ${k}`).join("\n") : "(none yet)"}

Questions:
${items.map((q) => `[${q.id}] ${q.text}${q.options.length ? ` | Options: ${q.options.map((o, i) => `${i + 1}) ${o}`).join("  ")}` : ""}${q.answer ? ` | Correct answer: ${q.answer}` : ""}`).join("\n")}

Return ONLY valid JSON, no markdown:
{"items":[{"id":"<same id as above>","year":1893,"month":9,"approx":false,"event":"Chicago Parliament of Religions"}]}
Return exactly one entry per question id.`;

const parse = (t) => JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));

export async function POST(req) {
  const d = await req.json().catch(() => null);
  const items = (Array.isArray(d?.items) ? d.items : []).slice(0, 25).map((q) => ({
    id: String(q.id ?? "").slice(0, 80),
    text: String(q.text ?? "").replace(/\s+/g, " ").slice(0, 600),
    options: (Array.isArray(q.options) ? q.options : []).slice(0, 4).map((o) => String(o ?? "").slice(0, 120)),
    answer: String(q.answer ?? "").slice(0, 160),
  })).filter((q) => q.id && q.text);
  if (!items.length) return Response.json({ error: "Nothing to arrange." }, { status: 400 });
  const known = (Array.isArray(d?.known) ? d.known : []).slice(0, 120).map((k) => String(k).slice(0, 60)).filter(Boolean);

  let text;
  try {
    text = await askGemini([{ text: PROMPT(items, known) }], { light: false, fast: true });
  } catch (e) {
    return Response.json({ error: e.message, daily: !!e.daily }, { status: e.status || 502 });
  }
  try {
    const ids = new Set(items.map((q) => q.id));
    const out = {};
    (parse(text).items || []).forEach((x) => {
      const id = String(x?.id ?? "");
      if (!ids.has(id)) return;
      const y = Number.isFinite(+x.year) && x.year !== null ? Math.round(+x.year) : null;
      const mo = Number.isInteger(+x.month) && +x.month >= 1 && +x.month <= 12 ? +x.month : 0;
      out[id] = { y: y !== null && y >= -10000 && y <= 2100 ? y : null, m: mo, e: String(x.event ?? "").trim().slice(0, 60), a: !!x.approx };
    });
    if (!Object.keys(out).length) throw new Error("empty");
    return Response.json({ items: out });
  } catch (e) {
    console.error("[timeline] parse failed:", e.message, text.slice(0, 200));
    return Response.json({ error: "Could not read the dates. Please try again." }, { status: 422 });
  }
}
