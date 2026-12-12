import { askGemini } from "../../../lib/gemini";
import { sanitizeSvg } from "../../../lib/svgSafe";
export const maxDuration = 90;

const L = (hi) => (hi ? "simple Hindi (Devanagari). Keep numbers, equations, option letters and formulas unchanged" : "simple English");
const arr = (v, n, len = 400) => (Array.isArray(v) ? v : []).map((x) => String(x ?? "").slice(0, len)).filter(Boolean).slice(0, n);
const str = (v, len = 600) => String(v ?? "").slice(0, len);

const SOLVE = (hi) => `You are a top SSC / competitive-exam mentor with 10+ years of coaching experience. A student has photographed ONE exam question. Read it from the image and solve it like a professional teacher: accurate, exam-focused, and easy to follow.

Rules:
- Read the question and options exactly from the image. If the image has several questions, solve the most prominent / first one only.
- Solve it yourself carefully and double-check the calculation. If you are not sure, lower the confidence and say what is unclear in "note".
- If the image is not a question or is unreadable, return {"readable": false, "note": "<short reason>"} and nothing else.
- Write all explanations in ${L(hi)}.
- Keep every item short and concrete. No markdown, no asterisks, no emoji.

Return ONLY valid JSON in exactly this shape:
{
 "readable": true,
 "question": "question text as printed",
 "options": ["option 1 text", "..."],
 "subject": "Quant | Reasoning | English | General Awareness | Science | Other",
 "topic": "specific topic, e.g. Percentage",
 "difficulty": "Easy | Medium | Hard",
 "seconds": 45,
 "confidence": "high | medium | low",
 "note": "only if something is unclear or ambiguous, else empty string",
 "answer": { "option": "A/B/C/D or 1/2/3/4 as printed, empty if no options", "value": "the final answer in one line" },
 "concept": { "title": "core idea name", "summary": "1-2 lines", "formulas": ["formula or rule", "..."] },
 "steps": [ { "title": "3-6 words", "work": "the working for this step with numbers" } ],
 "shortcut": { "title": "name of the fast method", "steps": ["step 1", "step 2"], "saves": "e.g. 20 sec vs 90 sec" },
 "tricks": ["memory trick, mnemonic or pattern"],
 "traps": ["common mistake examiners set here"],
 "tips": ["exam-day tip for this type of question"],
 "options_review": [ { "option": "A", "correct": false, "why": "one short line" } ],
 "revise": ["related formula / fact to revise next"]
}
Limits: steps 3-7 items, shortcut.steps 2-4, tricks 1-3, traps 1-3, tips 2-4, revise 2-4, options_review only if options exist.`;

const VISUAL = (d, hi) => `You are a visual tutor for SSC exam students. Draw a short visual explainer of 3 to 4 slides that makes the CONCEPT behind this question clear (not only the answer).

Topic: ${d.topic}
Question: ${d.question}
${d.options.length ? `Options:\n${d.options.map((o, i) => `${i + 1}. ${o}`).join("\n")}\n` : ""}Answer: ${d.answer}
Concept: ${d.concept}

SVG rules (strict):
- Each svg is self-contained, starts with <svg viewBox="0 0 640 400"> and a white background <rect>.
- Allowed tags only: svg, g, defs, marker, rect, circle, ellipse, line, polyline, polygon, path, text, tspan.
- No scripts, no <image>, no external links, no CSS <style>. Use attributes (fill, stroke) for colours. Palette: teal #0f766e, dark #1c1917, amber #d97706, green #059669, red #e11d48, light grey #e7e5e4.
- Visualise the idea: figure, flow with arrows, number line, table, Venn diagram, bars, balance, timeline, steps of the calculation, etc.
- Labels short (max 6 words), font-size 16 or more, font-family sans-serif, high contrast, nothing overlapping or cut off.
- Text language: ${L(hi)}.
- Slides go step by step: 1) the core idea, 2-3) the working, last) the answer and the trick to remember.
Each slide has "title" (max 6 words), "narration" (2-3 short sentences to be read aloud, same language), "svg".
Return ONLY valid JSON: {"slides":[{"title":"...","narration":"...","svg":"<svg ...>...</svg>"}]}`;

const parse = (t) => JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));

export async function POST(req) {
  const d = await req.json().catch(() => null);
  if (!d) return Response.json({ error: "Invalid request." }, { status: 400 });
  const hi = d.lang === "hi";

  // ---- Stage 2: visual concept slides (called after the solution is shown) ----
  if (d.stage === "visual") {
    const s = d.solved || {};
    const data = {
      topic: str(s.topic, 120), question: str(s.question, 3000),
      options: arr(s.options, 6, 300), answer: str(`${s.answer?.option || ""} ${s.answer?.value || ""}`.trim(), 300),
      concept: str(`${s.concept?.title || ""}: ${s.concept?.summary || ""}`, 500),
    };
    if (!data.question) return Response.json({ error: "Invalid request." }, { status: 400 });
    let text;
    try { text = await askGemini([{ text: VISUAL(data, hi) }], { light: true }); }
    catch (e) { return Response.json({ error: e.message, daily: !!e.daily }, { status: e.status || 502 }); }
    try {
      const slides = (Array.isArray(parse(text).slides) ? parse(text).slides : [])
        .map((x) => ({ title: str(x.title, 80), narration: str(x.narration, 600), svg: sanitizeSvg(x.svg) }))
        .filter((x) => x.svg).slice(0, 5);
      if (!slides.length) throw new Error("empty");
      return Response.json({ slides });
    } catch (e) {
      console.error("[solve:visual] parse failed:", e.message);
      return Response.json({ error: "Could not draw the diagram. Please try again." }, { status: 422 });
    }
  }

  // ---- Stage 1: read the photo and solve ----
  const m = typeof d.image === "string" && d.image.length < 6_000_000 ? d.image.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/) : null;
  if (!m) return Response.json({ error: "Please upload a clear JPG, PNG or WebP photo of the question." }, { status: 400 });
  let text;
  try {
    text = await askGemini([{ text: SOLVE(hi) }, { inline_data: { mime_type: m[1], data: m[2] } }], { light: false, fast: true });
  } catch (e) {
    return Response.json({ error: e.message, daily: !!e.daily }, { status: e.status || 502 });
  }
  try {
    const j = parse(text);
    if (j.readable === false) return Response.json({ error: str(j.note, 200) || "Could not find a question in this photo. Try a closer, brighter shot." }, { status: 422 });
    if (!j.question || !j.steps) throw new Error("incomplete");
    const solved = {
      question: str(j.question, 3000), options: arr(j.options, 6, 300),
      subject: str(j.subject, 40), topic: str(j.topic, 120), difficulty: str(j.difficulty, 12),
      seconds: Math.max(0, Math.min(600, parseInt(j.seconds) || 0)),
      confidence: ["high", "medium", "low"].includes(j.confidence) ? j.confidence : "medium",
      note: str(j.note, 300),
      answer: { option: str(j.answer?.option, 8), value: str(j.answer?.value, 300) },
      concept: { title: str(j.concept?.title, 120), summary: str(j.concept?.summary, 500), formulas: arr(j.concept?.formulas, 6, 200) },
      steps: (Array.isArray(j.steps) ? j.steps : []).slice(0, 8).map((x) => ({ title: str(x?.title, 80), work: str(x?.work, 500) })).filter((x) => x.work),
      shortcut: { title: str(j.shortcut?.title, 120), steps: arr(j.shortcut?.steps, 5, 300), saves: str(j.shortcut?.saves, 80) },
      tricks: arr(j.tricks, 3), traps: arr(j.traps, 3), tips: arr(j.tips, 4), revise: arr(j.revise, 4),
      optionsReview: (Array.isArray(j.options_review) ? j.options_review : []).slice(0, 6).map((x) => ({ option: str(x?.option, 8), correct: !!x?.correct, why: str(x?.why, 300) })),
    };
    if (!solved.steps.length) throw new Error("no steps");
    return Response.json({ solved });
  } catch (e) {
    console.error("[solve] parse failed:", e.message, text.slice(0, 200));
    return Response.json({ error: "Could not read the solution. Please try again." }, { status: 422 });
  }
}
