export const maxDuration = 120;

const PROMPT = `Niche SSC exam ke questions JSON me hain. Har item ke "text" aur "options" ka natural, exam-style Hindi (Devanagari) anuvaad karo.
Rules:
- Numbers, equations, math symbols, option ka order, letters/codes (jaise A, B, XC, BLZK) aur khali "" options bilkul waise hi rakho.
- Aam taur par use hone wale Hindi shabd likho. Proper nouns (naam, jagah) ka Devanagari me transliteration do.
- "\\n" line breaks waise hi rakho.
Sirf valid JSON do, koi extra text ya markdown nahi:
{"items":[{"id":"...","text":"...","options":["","","",""]}]}
Same id aur same order rakho.

`;

export async function POST(req) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return Response.json({ error: "ANTHROPIC_API_KEY .env.local me set nahi hai." }, { status: 500 });

  const { items } = await req.json().catch(() => ({}));
  if (!Array.isArray(items) || !items.length || items.length > 12)
    return Response.json({ error: "Galat request." }, { status: 400 });
  const clean = items.map((i) => ({
    id: String(i.id),
    text: String(i.text || ""),
    options: (Array.isArray(i.options) ? i.options : []).slice(0, 4).map(String),
  }));

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
      max_tokens: 16000,
      messages: [{ role: "user", content: PROMPT + JSON.stringify({ items: clean }) }],
    }),
  });
  const out = await res.json();
  if (!res.ok) return Response.json({ error: out.error?.message || "Claude API error" }, { status: 502 });

  try {
    const text = out.content.filter((c) => c.type === "text").map((c) => c.text).join("");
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
    return Response.json({ error: "Anuvaad padh nahi paya. Dobara try karo." }, { status: 422 });
  }
}
