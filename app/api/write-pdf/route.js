export const maxDuration = 180;

export async function POST(req) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return Response.json({ error: "GEMINI_API_KEY .env.local me set nahi hai." }, { status: 500 });

  const form = await req.formData();
  const file = form.get("file");
  const instruction = String(form.get("instruction") || "").trim();
  if (!file || typeof file === "string" || file.type !== "application/pdf") {
    return Response.json({ error: "Ek valid PDF upload karein." }, { status: 400 });
  }
  if (file.size > 30 * 1024 * 1024) return Response.json({ error: "PDF 30MB se chhoti honi chahiye." }, { status: 400 });
  if (instruction.length > 4000) return Response.json({ error: "Instruction 4000 characters se chhoti rakhein." }, { status: 400 });

  const prompt = `You are an expert exam-content writer and document editor.
Read the attached PDF carefully. Create a complete, well-organized document based on the PDF and the user's instruction.
User instruction: ${instruction || "Create detailed, structured study notes and a clear summary of this PDF."}

Important rules:
- Use the uploaded PDF as the primary source. Do not invent facts, questions, answers, dates, statistics, or citations.
- Preserve important names, formulas, tables, question numbering, and terminology.
- If something is unclear or unreadable, mark it as [PDF me spasht nahi hai] instead of guessing.
- Write in the language requested by the user; if no language is specified, use the dominant language of the PDF.
- Use a clean professional document structure with a title, headings, subheadings, bullet points, and numbered steps where useful.
- For exam material, include all relevant questions and answers only when supported by the PDF.
- Return the document text only. Do not include markdown code fences or comments about being an AI.`;

  try {
    const data = Buffer.from(await file.arrayBuffer()).toString("base64");
    const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [
          { inline_data: { mime_type: "application/pdf", data } },
          { text: prompt },
        ] }],
        generationConfig: { maxOutputTokens: 24000 },
      }),
      signal: AbortSignal.timeout(170000),
    });
    const out = await res.json();
    if (!res.ok) return Response.json({ error: out.error?.message || "Gemini API error" }, { status: 502 });
    const text = (out.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
    if (!text) return Response.json({ error: "Gemini se document generate nahi hua. Dobara try karein." }, { status: 422 });
    return Response.json({ title: file.name.replace(/\.pdf$/i, ""), content: text });
  } catch (error) {
    if (error.name === "TimeoutError") return Response.json({ error: "Document banane me timeout hua. Chhoti PDF ya shorter instruction try karein." }, { status: 504 });
    return Response.json({ error: "PDF se document generate nahi ho paya. Dobara try karein." }, { status: 502 });
  }
}
