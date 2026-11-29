import { PDFDocument } from "pdf-lib";

// PDF ko chhote page-chunks me todta hai taaki har chunk Gemini ko parallel me bheja ja sake.
// Har chunk (pehle ke baad) pichle chunk ka last page bhi leta hai (overlap), taaki page ke
// beech me kati hui question miss na ho. Chunk na ban sake to null (caller poora PDF bhejega).
export async function splitPdf(buf, { maxParts = 2, minPages = 14 } = {}) {
  try {
    const src = await PDFDocument.load(buf, { ignoreEncryption: true });
    const total = src.getPageCount();
    if (total < minPages) return null;
    const pagesPerChunk = Math.ceil(total / Math.max(1, maxParts));
    if (maxParts < 2) return null;
    const chunks = [];
    for (let start = 0; start < total; start += pagesPerChunk) {
      const from = Math.max(0, start - (start ? 1 : 0)); // 1 page overlap
      const to = Math.min(total, start + pagesPerChunk);
      const doc = await PDFDocument.create();
      const pages = await doc.copyPages(src, Array.from({ length: to - from }, (_, i) => from + i));
      pages.forEach((p) => doc.addPage(p));
      const bytes = await doc.save();
      chunks.push({ data: Buffer.from(bytes).toString("base64"), offset: from, from: from + 1, to });
    }
    return chunks.length > 1 ? chunks : null;
  } catch {
    return null;
  }
}
