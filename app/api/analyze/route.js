import { askGemini } from "../../../lib/gemini";
export const maxDuration = 300;

const PROMPT = `This is an SSC exam candidate response-sheet PDF. Extract one row per question.
The option with the green tick is the correct answer. "Chosen Option" is the candidate's answer (use 0 if it shows "--" or Not Answered).
Question numbers restart at 1 in each section. Use only these section names: "Reasoning", "General Awareness", "Quant", "English".

Choose the topic ONLY from this list:
- Reasoning: Verbal Analogy, Number Analogy / Set, Classification, Series, Coding-Decoding, Blood Relations, Syllogism, Mathematical Operations, Dictionary Order, Direction & Distance, Ranking & Order, Non-verbal, Other
- General Awareness: History & Culture, Geography, Polity, Economy, General Science, Current Affairs, Static GK
- Quant: Number System, Arithmetic, Algebra, Geometry, Mensuration, Trigonometry, Data Interpretation, Other
- English: Para Jumble, Narration & Voice, Spelling, Synonyms / Antonyms, Idioms & Phrases, Fill in Blanks / Collocation, Sentence Improvement, Error Spotting / Grammar, Cloze Test, Reading Comprehension, Other

Return ONLY valid JSON, with no extra text or markdown:
{"title":"exam name, date and shift","q":[["Reasoning",1,"Series","full question text exactly as in the paper (use \\n for new lines)",2,2,"correct answer text",["option 1","option 2","option 3","option 4"],3]]}
Row format: [section, qNo, topic, fullQuestionText, chosenOption (0 = skipped), correctOption, correctAnswerText, [4 option texts], pdfPage].
pdfPage is the PDF page number where the question appears (count the cover page as page 1).
Write out any statements, equations or table text that can be read as text. For a comprehension passage, include it only in the first sub-question's text and do not repeat it. For image-based options, use "" as the option text and "Option N" as correctAnswerText. Include every question and skip none. Do not output the candidate's name or roll number.`;

export async function POST(req) {
  const file = (await req.formData()).get("file");
  if (!file || typeof file === "string") return Response.json({ error: "No PDF received." }, { status: 400 });
  if (file.size > 14 * 1024 * 1024) return Response.json({ error: "PDF must be under 14 MB." }, { status: 400 });

  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  let text;
  try {
    text = await askGemini([{ inline_data: { mime_type: "application/pdf", data } }, { text: PROMPT }]);
  } catch (e) {
    return Response.json({ error: e.message }, { status: e.status || 502 });
  }

  try {
    const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    const q = json.q.filter((r) => Array.isArray(r) && r.length >= 7 && Number.isInteger(r[1]) && Number.isInteger(r[4]) && Number.isInteger(r[5]));
    if (!q.length) throw new Error("empty");
    q.forEach((r) => {
      r[7] = Array.isArray(r[7]) ? [...r[7], "", "", "", ""].slice(0, 4).map(String) : null;
      r[8] = Number.isInteger(r[8]) ? r[8] : null;
      r.length = 9;
    });
    return Response.json({ title: json.title, q });
  } catch {
    return Response.json({ error: "Could not read the paper data. Is this an SSC response-sheet PDF? Please try again." }, { status: 422 });
  }
}
