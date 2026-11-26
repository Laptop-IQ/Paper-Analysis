import { askGemini } from "../../../lib/gemini";
export const maxDuration = 60;

// One request finds the figures of several questions that sit on the same PDF page.
const PROMPT = (d) => `This image is page ${d.pageNo} of an SSC exam response-sheet PDF.
For each question below, locate the image, diagram, figure or table-picture that belongs to THAT question. Include image-based answer options if the options are pictures. Do NOT include other questions or the question's plain text.
Questions on this page:
${d.items.map((q, i) => `${i + 1}. Question ${q.no} (${q.section}) begins: "${q.text}"`).join("\n")}
For each, give ONE tight bounding box around all of its visuals as [ymin, xmin, ymax, xmax], each a number from 0 to 1000 (fractions of page height/width). If a question has no visual on this page, use found:false.
Return ONLY valid JSON, in the same order: {"results":[{"n":1,"found":true,"box":[ymin,xmin,ymax,xmax]}]}`;

export async function POST(req) {
  const d = await req.json().catch(() => null);
  const m = typeof d?.image === "string" && d.image.length < 6_000_000
    ? d.image.match(/^data:(image\/(?:jpeg|png));base64,(.+)$/) : null;
  if (!m || !Array.isArray(d.items) || !d.items.length || d.items.length > 8)
    return Response.json({ error: "Invalid request." }, { status: 400 });
  const data = {
    pageNo: Number(d.page) || 0,
    items: d.items.map((q) => ({
      no: String(q.no || ""), section: String(q.section || ""),
      text: String(q.text || "").replace(/\s+/g, " ").slice(0, 140),
    })),
  };

  let text;
  try {
    text = await askGemini([{ text: PROMPT(data) }, { inline_data: { mime_type: m[1], data: m[2] } }], { light: true });
  } catch (e) {
    return Response.json({ error: e.message }, { status: e.status || 502 });
  }
  try {
    const j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    const results = data.items.map((_, i) => {
      const r = (j.results || []).find((x) => x.n === i + 1) || (j.results || [])[i];
      const b = r?.box;
      if (!r?.found || !Array.isArray(b) || b.length !== 4 || b.some((n) => typeof n !== "number")) return { found: false };
      const [y1, x1, y2, x2] = b.map((n) => Math.max(0, Math.min(1000, n)));
      return y2 - y1 < 10 || x2 - x1 < 10 ? { found: false } : { found: true, box: [y1, x1, y2, x2] };
    });
    return Response.json({ results });
  } catch {
    return Response.json({ error: "Could not read the AI response. Please try again." }, { status: 422 });
  }
}
