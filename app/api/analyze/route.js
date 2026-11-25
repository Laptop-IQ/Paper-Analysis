export const maxDuration = 300;

const PROMPT = `Ye ek SSC exam ka candidate response sheet PDF hai. Har question ke liye ek row nikalo.
Green tick wala option = sahi answer. "Chosen Option" = candidate ka jawab ("--" ya Not Answered ho to 0).
Question number har section me 1 se restart hota hai. Sections ke naam sirf ye rakho: "Reasoning", "General Awareness", "Quant", "English".

Topic sirf is list me se chuno:
- Reasoning: Verbal Analogy, Number Analogy / Set, Classification, Series, Coding-Decoding, Blood Relations, Syllogism, Mathematical Operations, Dictionary Order, Direction & Distance, Ranking & Order, Non-verbal, Other
- General Awareness: History & Culture, Geography, Polity, Economy, General Science, Current Affairs, Static GK
- Quant: Number System, Arithmetic, Algebra, Geometry, Mensuration, Trigonometry, Data Interpretation, Other
- English: Para Jumble, Narration & Voice, Spelling, Synonyms / Antonyms, Idioms & Phrases, Fill in Blanks / Collocation, Sentence Improvement, Error Spotting / Grammar, Cloze Test, Reading Comprehension, Other

Sirf valid JSON do, koi extra text ya markdown nahi:
{"title":"exam ka naam, date aur shift","q":[["Reasoning",1,"Series","question ka poora text, bilkul paper jaisa (naye line ke liye \\n)",2,2,"sahi answer ka text",["option 1","option 2","option 3","option 4"],3]]}
Row format: [section, qNo, topic, fullQuestionText, chosenOption(0=skipped), correctOption, correctAnswerText, [4 options ka text], pdfPage]. pdfPage = PDF ka wo page number jahan ye question dikhta hai (cover page ko page 1 gino).
Question me jo bhi statements, equations ya table text me padhne layak ho wo poora likho. Comprehension passage sirf pehle sub-question ke text me likho, baaki me repeat mat karo. Figure/image wale options ke liye option text "" (khali) rakho aur correctAnswerText me "Option N" likho. Saare questions do, koi mat chhodo. Candidate ka naam ya roll number output me mat likhna.`;

export async function POST(req) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return Response.json({ error: "ANTHROPIC_API_KEY .env.local me set nahi hai." }, { status: 500 });

  const file = (await req.formData()).get("file");
  if (!file || typeof file === "string") return Response.json({ error: "PDF nahi mili." }, { status: 400 });
  if (file.size > 30 * 1024 * 1024) return Response.json({ error: "PDF 30MB se chhoti honi chahiye." }, { status: 400 });

  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
      max_tokens: 32000,
      messages: [{
        role: "user",
        content: [
          { type: "document", source: { type: "base64", media_type: "application/pdf", data } },
          { type: "text", text: PROMPT },
        ],
      }],
    }),
  });

  const out = await res.json();
  if (!res.ok) return Response.json({ error: out.error?.message || "Claude API error" }, { status: 502 });

  try {
    const text = out.content.filter((c) => c.type === "text").map((c) => c.text).join("");
    const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    const q = json.q.filter((r) => Array.isArray(r) && r.length >= 7 && Number.isInteger(r[1]) && Number.isInteger(r[4]) && Number.isInteger(r[5]));
    if (!q.length) throw new Error("empty");
    q.forEach((r) => { r[7] = Array.isArray(r[7]) ? [...r[7], "", "", "", ""].slice(0, 4).map(String) : null; r[8] = Number.isInteger(r[8]) ? r[8] : null; r.length = 9; });
    return Response.json({ title: json.title, q });
  } catch {
    return Response.json({ error: "Paper ka data padh nahi paya. Kya ye SSC response-sheet PDF hai? Dobara try karo." }, { status: 422 });
  }
}
