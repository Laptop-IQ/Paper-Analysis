import { askGemini } from "../../../lib/gemini";
export const maxDuration = 60;

const PROMPT = (
  section,
  topic,
  hindi,
) => `You are an expert SSC CGL tutor. Teach the topic "${topic}" (section: ${section}) to a student from absolute basics up to exam-level advanced, so the concept becomes crystal clear, and give the fastest exam shortcuts.

LANGUAGE RULE (very important): ${
  hindi
    ? "Write EVERYTHING in pure Hindi (Devanagari script): intro, level titles, points, examples, solutions, shortcut names, tricks, mistakes, practice questions and answers, diagram titles, captions and diagram labels. Do not use English or Hinglish (Roman-script Hindi) words; use Hindi terms (e.g. प्रतिशत, अनुपात, औसत). Only numbers, symbols, variables and formulas stay as they are."
    : "Write EVERYTHING in plain English only: intro, level titles, points, examples, solutions, shortcut names, tricks, mistakes, practice questions and answers, diagram titles, captions and diagram labels. Do not use any Hindi or Hinglish (Roman-script Hindi) words anywhere."
} Never mix the two languages. Be concise and exam-focused.

Return ONLY valid JSON (no markdown, no code fences) in exactly this shape:
{
  "intro": "2-3 lines: what this topic is and why it matters in SSC CGL",
  "levels": [
    {"title": "${hindi ? "बुनियादी" : "Basic"}", "points": ["core definitions / formulas, one per item"], "example": {"q": "a simple SSC-style question", "solution": "step-by-step solution"}},
    {"title": "${hindi ? "मध्यम" : "Intermediate"}", "points": ["..."], "example": {"q": "...", "solution": "..."}},
    {"title": "${hindi ? "उन्नत" : "Advanced"}", "points": ["..."], "example": {"q": "...", "solution": "..."}}
  ],
  "diagrams": [
    {"title": "short title", "svg": "<svg ...>...</svg>", "caption": "one line explaining what to notice"}
  ],
  "shortcuts": [
    {"name": "trick name", "trick": "how to apply it fast", "example": "tiny worked example showing the time saved"}
  ],
  "mistakes": ["common mistakes students make"],
  "practice": [{"q": "question", "a": "answer with a one-line hint"}]
}

Rules:
- 3 levels (in this order: basic, intermediate, advanced), 3-5 points each. 4-6 shortcuts. 3-4 common mistakes. 3 practice questions.
- Give 1 to 3 diagrams that genuinely help understand THIS topic (for example: a labelled figure, a flowchart, a number line, a table layout, a Venn diagram, a formula map).
- Each SVG MUST: be one self-contained <svg> with viewBox='0 0 420 260' and xmlns='http://www.w3.org/2000/svg'; use SINGLE quotes for every attribute (so the JSON stays valid); use only rect, circle, ellipse, line, polyline, polygon, path, text, g; white or light background rect; dark strokes (#333); text font-size 12-14 and font-family sans-serif; no scripts, styles, images, links or animation; labels in the lesson language; nothing overlapping.
- If the topic has no meaningful visual, return a simple formula-map or flowchart diagram instead of leaving diagrams empty.`;

const S = (v, n = 1500) => String(v ?? "").slice(0, n);
const A = (v, f, max) => (Array.isArray(v) ? v.slice(0, max) : []).map(f);

// SVG sirf <img> me data: URI se dikhayenge (scripts wahan chalti nahi), phir bhi risky cheezein hata dete hain.
function cleanSvg(v) {
  let s = String(v || "").trim();
  if (!/^<svg[\s>]/i.test(s) || !/<\/svg>\s*$/i.test(s) || s.length > 9000)
    return "";
  if (
    /<script|<style|<foreignObject|<image|<iframe|<animate|<set[\s>]|<a[\s>]|\son\w+\s*=|href\s*=|xlink|javascript:|data:/i.test(
      s,
    )
  )
    return "";
  if (!/xmlns\s*=/.test(s))
    s = s.replace(/^<svg/i, "<svg xmlns='http://www.w3.org/2000/svg'");
  return s;
}

export async function POST(req) {
  const d = await req.json().catch(() => null);
  if (
    !d ||
    typeof d.topic !== "string" ||
    !d.topic.trim() ||
    d.topic.length > 100
  )
    return Response.json({ error: "Invalid request." }, { status: 400 });
  const section = S(d.section, 60),
    topic = S(d.topic, 100);

  let text;
  try {
    text = await askGemini(
      [{ text: PROMPT(section, topic, d.lang === "hi") }],
      { light: true },
    );
  } catch (e) {
    return Response.json({ error: e.message }, { status: e.status || 502 });
  }
  try {
    const j = JSON.parse(
      text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
    );
    const lesson = {
      intro: S(j.intro),
      levels: A(
        j.levels,
        (l) => ({
          title: S(l?.title, 60),
          points: A(l?.points, (p) => S(p, 400), 8),
          example: {
            q: S(l?.example?.q),
            solution: S(l?.example?.solution, 2000),
          },
        }),
        4,
      ),
      diagrams: A(
        j.diagrams,
        (g) => ({
          title: S(g?.title, 100),
          svg: cleanSvg(g?.svg),
          caption: S(g?.caption, 300),
        }),
        3,
      ).filter((g) => g.svg),
      shortcuts: A(
        j.shortcuts,
        (s) => ({
          name: S(s?.name, 100),
          trick: S(s?.trick, 600),
          example: S(s?.example, 600),
        }),
        8,
      ),
      mistakes: A(j.mistakes, (m) => S(m, 300), 6),
      practice: A(j.practice, (p) => ({ q: S(p?.q, 600), a: S(p?.a, 600) }), 4),
    };
    if (!lesson.levels.length && !lesson.shortcuts.length)
      throw new Error("empty");
    return Response.json({ lesson });
  } catch {
    return Response.json(
      { error: "Lesson padh nahi paye. Please dobara try karo." },
      { status: 422 },
    );
  }
}
