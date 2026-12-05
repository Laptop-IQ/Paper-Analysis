import { askGemini } from "../../../lib/gemini";
import { sanitizeSvg } from "../../../lib/svgSafe";
export const maxDuration = 90;

const PROMPT = (d, hindi, many) => `You are a visual tutor for SSC exam students. Create ${many ? "a short visual explainer of 4 to 5 slides" : "ONE clear diagram"} that helps the student understand the CONCEPT behind this question (not just the answer).

Section: ${d.section}
Topic: ${d.topic}
Question: ${d.text}
Options:
${d.options.map((o, i) => `${i + 1}. ${o || "(image option)"}`).join("\n")}
Correct option (official key): ${d.correct}${d.ans ? ` - ${d.ans}` : ""}

SVG rules (strict):
- Each svg is self-contained, starts with <svg viewBox="0 0 640 400"> and a white background <rect>.
- Allowed tags only: svg, g, defs, marker, rect, circle, ellipse, line, polyline, polygon, path, text, tspan.
- No scripts, no <image>, no external links, no CSS <style>. Use attributes (fill, stroke) for colours.
- Visualise the idea: a figure, flow/arrows, number line, table, Venn diagram, timeline, map sketch, balance, steps of a calculation, etc.
- Labels short (max 6 words), font-size 16 or more, font-family sans-serif, high contrast, nothing overlapping or cut off.
- Text language: ${hindi ? "simple Hindi (Devanagari); keep numbers, equations and letter codes unchanged" : "simple English"}.
${many ? "- Slides go step by step: 1) the core idea, 2-4) the working or reasoning, last) the answer and a trick to remember." : ""}
Each slide has: "title" (max 6 words), "narration" (2-3 short sentences to be read aloud, same language), "svg".
Treat the official answer key as correct.

Return ONLY valid JSON: {"slides":[{"title":"...","narration":"...","svg":"<svg ...>...</svg>"}]}`;

export async function POST(req) {
  const d = await req.json().catch(() => null);
  if (!d || typeof d.text !== "string" || !Array.isArray(d.options) || !Number.isInteger(d.correct))
    return Response.json({ error: "Invalid request." }, { status: 400 });
  const many = d.mode === "explainer";
  const data = {
    section: String(d.section || ""), topic: String(d.topic || ""),
    text: d.text.slice(0, 4000),
    options: d.options.slice(0, 4).map((o) => String(o || "").slice(0, 300)),
    correct: d.correct, ans: String(d.ans || "").slice(0, 300),
  };
  const parts = [{ text: PROMPT(data, d.lang === "hi", many) }];
  const m = typeof d.image === "string" && d.image.length < 4_000_000 ? d.image.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/) : null;
  if (m) parts.push({ inline_data: { mime_type: m[1], data: m[2] } });

  let text;
  try {
    text = await askGemini(parts, { light: !many });
  } catch (e) {
    return Response.json({ error: e.message, daily: !!e.daily }, { status: e.status || 502 });
  }
  try {
    const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    const slides = (Array.isArray(json.slides) ? json.slides : [])
      .map((s) => ({ title: String(s.title || "").slice(0, 80), narration: String(s.narration || "").slice(0, 600), svg: sanitizeSvg(s.svg) }))
      .filter((s) => s.svg)
      .slice(0, 6);
    if (!slides.length) throw new Error("empty");
    return Response.json({ slides });
  } catch (e) {
    console.error("[visual] parse failed:", e.message, text.slice(0, 200));
    return Response.json({ error: "Could not draw the diagram. Please try again." }, { status: 422 });
  }
}
