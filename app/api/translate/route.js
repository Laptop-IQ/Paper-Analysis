import { askGemini } from "../../../lib/gemini";
export const maxDuration = 120;

const PROMPT = `Below are SSC exam questions as JSON. Translate each item's "text" and "options" into natural, exam-style Hindi (Devanagari).
Rules:
- Keep numbers, equations, math symbols, option order, letters/codes (like A, B, XC, BLZK) and empty "" options exactly as they are.
- Use commonly used Hindi terms. Transliterate proper nouns (names, places) into Devanagari.
- Keep "\\n" line breaks as they are.
Return ONLY valid JSON, with no extra text or markdown:
{"items":[{"id":"...","text":"...","options":["","","",""]}]}
Keep the same ids and the same order.

`;

export async function POST(req) {
  const { items } = await req.json().catch(() => ({}));
  if (!Array.isArray(items) || !items.length || items.length > 30)
    return Response.json({ error: "Invalid request." }, { status: 400 });
  const clean = items.map((i) => ({
    id: String(i.id),
    text: String(i.text || ""),
    options: (Array.isArray(i.options) ? i.options : []).slice(0, 4).map(String),
  }));

  let text;
  try {
    text = await askGemini([{ text: PROMPT + JSON.stringify({ items: clean }) }], { light: true });
  } catch (e) {
    return Response.json({ error: e.message }, { status: e.status || 502 });
  }

  try {
    const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    const byId = Object.fromEntries(json.items.map((i) => [i.id, i]));
    const result = clean.map((c) => {
      const t = byId[c.id];
      if (!t) throw new Error("missing");
      const options = [...(t.options || []), "", "", "", ""].slice(0, 4).map((o, k) => (c.options[k] ? String(o) : ""));
      return { id: c.id, text: String(t.text || c.text), options };
    });
    return Response.json({ items: result });
  } catch {
    return Response.json({ error: "Could not read the translation. Please try again." }, { status: 422 });
  }
}
