import { askGemini } from "../../../lib/gemini";
export const maxDuration = 60;

// Full-topic revision notes: What / When / Why / Key facts / Shortcut tips / Exam traps / Quick revision.
const HEADS = {
  en: ["What", "When", "Why", "Key facts", "Shortcut tips", "Exam traps", "Quick revision"],
  hi: ["क्या", "कब", "क्यों", "मुख्य तथ्य", "शॉर्टकट टिप्स", "परीक्षा में आम गलतियाँ", "झटपट दोहराव"],
};

const PROMPT = (d, hindi) => `You are an expert SSC exam tutor. A student just met the question below and wants to understand the WHOLE topic around it so they can score in the exam. Write revision notes about the topic/concept this question belongs to (not only this single question).

Section: ${d.section}
Topic: ${d.topic}
${d.concept ? `Concept: ${d.concept}\n` : ""}Question: ${d.text}
Options:
${d.options.map((o, i) => `${i + 1}. ${o || "(image option)"}`).join("\n")}
Correct option (official answer key): ${d.correct}${d.ans ? ` — ${d.ans}` : ""}

Use EXACTLY these ${HEADS.en.length} headings, in this order: ${(hindi ? HEADS.hi : HEADS.en).map((h) => `"${h}"`).join(", ")}.
What each heading should hold:
- ${hindi ? HEADS.hi[0] : HEADS.en[0]}: what the topic/concept is (definition, background, formula).
- ${hindi ? HEADS.hi[1] : HEADS.en[1]}: for GK/history/polity/science = dates, era and timeline; for maths/reasoning/English = when to use which method or rule.
- ${hindi ? HEADS.hi[2] : HEADS.en[2]}: causes and significance (GK), or why the method works (maths/reasoning).
- ${hindi ? HEADS.hi[3] : HEADS.en[3]}: the facts or formulas SSC repeatedly asks (who, where, which, how many).
- ${hindi ? HEADS.hi[4] : HEADS.en[4]}: memory tricks, mnemonics, patterns and fast calculation shortcuts, each with a tiny example.
- ${hindi ? HEADS.hi[5] : HEADS.en[5]}: confusing look-alike options and mistakes students make in this topic.
- ${hindi ? HEADS.hi[6] : HEADS.en[6]}: 3 one-line points to revise in one minute before the exam.

ACCURACY RULES (very important): accuracy matters more than coverage. Include only facts you are certain about. Never invent dates, names, numbers or associations; never link a person, event or place to this topic unless they truly belong to it. If unsure, leave that fact out. Treat the official answer key as correct.

LANGUAGE RULE: write EVERYTHING in ${hindi ? "simple Hindi (Devanagari script), with person/place names also in Devanagari; numbers, formulas and symbols stay as they are. No English or Hinglish words" : "plain English only, no Hindi or Hinglish words"}. Write short, complete sentences that sound natural when read aloud. Give 3-5 points under each heading, one or two sentences per point, and keep the total under 450 words. Plain text only, no markdown.

Return ONLY valid JSON, with no extra text: {"title":"short topic title","sections":[{"heading":"...","points":["..."]}]}`;

const S = (v, n) => String(v ?? "").slice(0, n);
// Har point ke end me viram chinh, taaki audio me sahi ruk-ruk kar padha jaye.
const end = (t, hindi) => (/[.!?।]$/.test(t) ? t : t + (hindi ? "।" : "."));

export async function POST(req) {
  const d = await req.json().catch(() => null);
  if (!d || typeof d.text !== "string" || !Array.isArray(d.options) || !Number.isInteger(d.correct))
    return Response.json({ error: "Invalid request." }, { status: 400 });
  const hindi = d.lang === "hi";
  const data = {
    section: S(d.section, 80), topic: S(d.topic, 120), concept: S(d.concept, 120),
    text: S(d.text, 4000),
    options: d.options.slice(0, 4).map((o) => S(o, 400)),
    correct: d.correct, ans: S(d.ans, 400),
  };

  let text;
  try {
    // Facts ke liye main model (lite model GK me galti karta hai). Quota bachana ho to GEMINI_EXPLAIN_LIGHT=1.
    text = await askGemini([{ text: PROMPT(data, hindi) }], { light: process.env.GEMINI_EXPLAIN_LIGHT === "1" });
  } catch (e) {
    return Response.json({ error: e.message }, { status: e.status || 502 });
  }
  try {
    const j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    const sections = (Array.isArray(j.sections) ? j.sections : [])
      .slice(0, 8)
      .map((s) => ({
        heading: S(s?.heading, 60).trim(),
        points: (Array.isArray(s?.points) ? s.points : []).slice(0, 6).map((p) => end(S(p, 500).trim(), hindi)).filter((p) => p.length > 1),
      }))
      .filter((s) => s.heading && s.points.length);
    if (sections.length < 3) throw new Error("empty");
    return Response.json({ notes: { title: S(j.title, 120), sections } });
  } catch {
    return Response.json({ error: "Could not read the topic notes. Please try again." }, { status: 422 });
  }
}
