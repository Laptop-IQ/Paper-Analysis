import { askGemini, streamGemini } from "../../../lib/gemini";
export const maxDuration = 60;

const HEAD = {
  en: { ans: "Correct answer", concept: "Concept", sol: "Step-by-step solution", wrong: "Why the other options are wrong", short: "Shortcut (fast method)", mem: "Memory trick", trap: "Common trap", more: "Also revise" },
  hi: { ans: "सही उत्तर", concept: "मूल अवधारणा", sol: "हल (चरण-दर-चरण)", wrong: "बाकी विकल्प क्यों गलत हैं", short: "शॉर्टकट (तेज़ तरीका)", mem: "याद रखने की ट्रिक", trap: "सावधानी (आम गलती)", more: "इन्हें भी पढ़ें" },
};
const HINT = {
  Quant: "Shortcut: give the fastest exam method (formula shortcut, approximation, Vedic maths, ratio trick or option elimination) that solves it in under 30 seconds.",
  Reasoning: "Shortcut: give the quick pattern/rule to crack this type in under 30 seconds (and how to eliminate options).",
  English: "Shortcut: give the grammar/vocabulary rule that decides the answer, with one short example sentence.",
  "General Awareness": "Shortcut: give a quick way to recall or eliminate options. Do not invent facts; if unsure, rely on the answer key.",
};

const PROMPT = (d, hindi, stream) => {
  const H = HEAD[hindi ? "hi" : "en"];
  const wrongNote = d.chosen && d.chosen !== d.correct ? `Start this part with why the student's chosen option ${d.chosen} is wrong, then` : "Then";
  return `You are a top SSC CGL mentor with 10+ years of coaching experience. Answer like a professional teacher: precise, well structured, exam-focused, and encouraging.

Section: ${d.section}
Topic: ${d.topic}
Question: ${d.text}
Options:
${d.options.map((o, i) => `${i + 1}. ${o || "(image option)"}`).join("\n")}
Correct option (official answer key): ${d.correct}${d.ans ? ` - ${d.ans}` : ""}
${d.chosen ? `The student chose option ${d.chosen}${d.chosen === d.correct ? " (correct)" : " (wrong)"}.` : "The student skipped this question."}
${d.hasImage ? "An image of the question's figure/diagram is attached; use it." : ""}
${d.needsPdf ? "Note: part of this question (a figure, table or image option) is not available as text. Explain as far as the available text allows and say clearly if something cannot be verified." : ""}

Write in ${hindi ? "simple Hindi (Devanagari). Keep numbers, equations, option numbers and letter codes unchanged" : "simple English"}.
Use EXACTLY these sections, each heading on its own line starting with its emoji, content on the lines below it. Plain text only: no markdown, no asterisks. Leave a blank line between sections.

✅ ${H.ans}
Option number and the answer in one line.

📘 ${H.concept}
The core idea, rule or formula in 1-2 lines.

🧮 ${H.sol}
Numbered steps showing the working clearly and correctly.

❌ ${H.wrong}
${wrongNote} one short line for each remaining wrong option.

⚡ ${H.short}
${HINT[d.section] || HINT.Reasoning}

🧠 ${H.mem}
One memorable trick (mnemonic, acronym, rhyme, pattern or mini-story) so the student never forgets this.

⚠️ ${H.trap}
The common mistake or trap examiners set here.

🔗 ${H.more}
2-3 related points/formulas/facts to revise next.

Treat the official answer key as correct. Keep the whole answer under 300 words.
${stream ? "Start directly with the first heading. No JSON." : 'Return ONLY valid JSON with no extra text: {"explanation":"..."} using \\n for line breaks.'}`;
};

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
  const parts = [{ text: PROMPT(data, d.lang === "hi", !!d.stream) }];
  if (m) parts.push({ inline_data: { mime_type: m[1], data: m[2] } });

  // Streaming: pehla shabd aate hi bhejna shuru (3-5 second me dikhne lagta hai)
  if (d.stream) {
    const it = streamGemini(parts, { light: true, maxOutputTokens: 2500 })[Symbol.asyncIterator]();
    let first;
    try {
      first = await it.next();
      if (first.done) throw Object.assign(new Error("Gemini returned an empty response."), { status: 502 });
    } catch (e) {
      // Quota khatam hone par fallback bekaar hai; baaki errors (5xx, 400, empty) par purana non-stream tarika try karo
      if (e.daily || e.status === 429 || e.status === 500) return Response.json({ error: e.message, daily: !!e.daily }, { status: e.status || 502 });
      console.error("[explain] stream failed, falling back:", e.message);
      try {
        const alt = [{ text: PROMPT(data, d.lang === "hi", false) }, ...parts.slice(1)];
        const t = await askGemini(alt, { light: true });
        const j = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
        if (!j.explanation) throw new Error("empty");
        return new Response(String(j.explanation), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
      } catch (e2) {
        return Response.json({ error: e2.status ? e2.message : "Could not read the explanation. Please try again." }, { status: e2.status || 422 });
      }
    }
    const enc = new TextEncoder();
    const body = new ReadableStream({
      async start(c) {
        c.enqueue(enc.encode(first.value));
        try {
          for (;;) {
            const n = await it.next();
            if (n.done) break;
            c.enqueue(enc.encode(n.value));
          }
        } catch (e) {
          console.error("[explain] stream broke:", e.message);
        }
        c.close();
      },
    });
    return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  }

  let text;
  try {
    text = await askGemini(parts, { light: true });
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
