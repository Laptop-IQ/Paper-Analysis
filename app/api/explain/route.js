import { askGemini } from "../../../lib/gemini";
export const maxDuration = 60;

const PROMPT = (d, hindi) => `You are an expert SSC exam tutor. Explain the solution to this question for a student preparing for SSC CGL.

Section: ${d.section}
Topic: ${d.topic}
Question: ${d.text}
Options:
${d.options.map((o, i) => `${i + 1}. ${o || "(image option)"}`).join("\n")}
Correct option (from the official answer key): ${d.correct}${d.ans ? ` — ${d.ans}` : ""}
${d.chosen ? `The student chose option ${d.chosen}${d.chosen === d.correct ? " (correct)" : " (wrong)"}.` : "The student skipped this question."}
${d.hasImage ? "An image of the question's figure/diagram is attached; use it." : ""}
${d.needsPdf ? "Note: part of this question (a figure, table or image option) is not available as text. Explain as far as the available text allows and say clearly if something cannot be verified." : ""}

Write the explanation in ${hindi ? "simple Hindi (Devanagari). Keep numbers, equations and option letters/codes unchanged" : "simple English"}:
1. Why the correct option is right: give the step-by-step working or reasoning.
2. ${d.chosen && d.chosen !== d.correct ? "Why the student's chosen option is wrong." : "Why the other options are wrong (briefly)."}
3. One short trick or tip to remember for this topic.
ACCURACY RULES (very important): Treat the official answer key as correct. State only facts you are certain about. Never invent dates, names, numbers or connections. When you explain a wrong option that is a person, event, place or term, say only what it is genuinely known for; never attach it to the topic of the question unless it truly belongs there. If you are not sure about a wrong option, just say it does not match the correct answer instead of guessing details.
Keep it concise (under 180 words). Use \\n for line breaks and plain text only, no markdown.

Return ONLY valid JSON, with no extra text: {"explanation":"..."}`;

export async function POST(req) {
  const d = await req.json().catch(() => null);
  if (!d || typeof d.text !== "string" || !Array.isArray(d.options) || !Number.isInteger(d.correct))
    return Response.json({ error: "Invalid request." }, { status: 400 });
  const data = {
    section: String(d.section || ""), topic: String(d.topic || ""),
    text: d.text.slice(0, 6000),
    options: d.options.slice(0, 4).map((o) => String(o || "").slice(0, 500)),
    correct: d.correct, ans: String(d.ans || "").slice(0, 500),
    chosen: Number.isInteger(d.chosen) ? d.chosen : 0, needsPdf: !!d.needsPdf,
    hasImage: false,
  };

  const m = typeof d.image === "string" && d.image.length < 4_000_000 ? d.image.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/) : null;
  data.hasImage = !!m;
  const parts = [{ text: PROMPT(data, d.lang === "hi") }];
  if (m) parts.push({ inline_data: { mime_type: m[1], data: m[2] } });

  let text;
  try {
    // Facts (history, GK) me chhota "lite" model galti karta hai, isliye main model; quota bachana ho to .env.local me GEMINI_EXPLAIN_LIGHT=1.
    text = await askGemini(parts, { light: process.env.GEMINI_EXPLAIN_LIGHT === "1" });
  } catch (e) {
    return Response.json({ error: e.message }, { status: e.status || 502 });
  }
  try {
    const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    if (!json.explanation) throw new Error("empty");
    return Response.json({ explanation: String(json.explanation) });
  } catch {
    return Response.json({ error: "Could not read the explanation. Please try again." }, { status: 422 });
  }
}
