import { askGemini } from "../../../lib/gemini";
export const maxDuration = 300;

const PROMPT = `This is an SSC exam candidate response-sheet PDF. Extract one row per question.
The option with the green tick is the correct answer. "Chosen Option" is the candidate's answer (use 0 if it shows "--" or Not Answered).
Question numbers restart at 1 in each section. Use only these section names: "Reasoning", "General Awareness", "Quant", "English".

Choose the topic ONLY from this list:
- Reasoning (use ONLY the category name before the colon as the topic; the words after the colon are just hints):
  - Analogy: Semantic Analogy, Number Analogy, Alphabet Analogy, Figural Analogy
  - Classification: Semantic Classification, Number Classification, Figural Classification
  - Series: Number Series, Alphabet Series, Figure Series, Semantic Series
  - Coding-Decoding: Letter Coding, Number Coding, Symbol Coding
  - Blood Relations: Family Tree, Coded Blood Relations
  - Direction & Distance: Direction Test, Distance, Position
  - Ranking & Order: Ranking, Position, Order Arrangement
  - Syllogism: Basic Syllogism, Venn Diagram Based Questions
  - Venn Diagram: Logical Venn Diagrams, Set Relationships
  - Mathematical Operations: Symbol Interchange, Numerical Operations
  - Arithmetical Reasoning: Mathematical Logic, Word Problems
  - Statement Based Reasoning: Statement & Conclusion, Inference, Assumption
  - Decision Making: Judgment, Decision Making, Problem Solving
  - Non-Verbal Reasoning: Mirror Image, Water Image, Paper Folding, Paper Cutting
  - Figure Based Reasoning: Embedded Figures, Figure Completion, Pattern Folding
  - Space Visualization: Spatial Orientation, Visual Memory, Observation
  - Word Based Reasoning: Word Building, Letter Classification
  - Analytical Reasoning: Critical Thinking, Logical Analysis
  - Social & Emotional Intelligence: Emotional Intelligence, Social Intelligence, Relationship Concepts
  - Other (only if a question truly fits none of the above)
- General Awareness (use ONLY the category name before the colon as the topic; the words after the colon are just hints):
  - History: Ancient History, Medieval History, Modern History, Indian Freedom Movement, World History
  - Geography: Indian Geography, World Geography, Physical Geography, Climate, Rivers, Mountains
  - Indian Polity: Constitution, Fundamental Rights, DPSP, Parliament, President, Prime Minister, Judiciary
  - Indian Economy: Basic Economics, Banking, Budget, Taxation, National Income
  - General Science: Physics, Chemistry, Biology
  - Science & Technology: Space Technology, ISRO, Inventions, Discoveries, IT
  - Environment: Ecology, Biodiversity, Pollution, Climate Change
  - Current Affairs: National News, International News, Government Schemes, Appointments
  - Static GK: Countries & Capitals, National Symbols, Important Places
  - Books & Authors: Indian Authors, International Authors, Famous Books
  - Sports: National Sports, International Sports, Tournaments, Cups & Trophies
  - Important Days: National Days, International Days, Important Events
  - Awards & Honours: National Awards, International Awards, Civilian Awards
  - Art & Culture: Classical Dance, Folk Dance, Music, Festivals, Architecture
  - Organizations: UN, WHO, IMF, World Bank, International Organizations
  - Important Personalities: Famous Personalities, Historical Personalities, People in News
  - Government Schemes: Central Schemes, State Schemes, Social Welfare Schemes
  - Other (only if a question truly fits none of the above)
- Quant (use ONLY the category name before the colon as the topic; the words after the colon are just hints for classifying):
  - Number System: Whole Numbers, Integers, Decimals, Fractions, Number Relationships
  - Percentage: Basic Percentage, Percentage Increase/Decrease
  - Ratio & Proportion: Ratio, Proportion, Direct & Inverse Proportion
  - Average: Simple Average, Weighted Average
  - Profit & Loss: Profit, Loss, Discount, Marked Price
  - Interest: Simple Interest, Compound Interest
  - Partnership: Simple Partnership, Compound Partnership
  - Mixture & Alligation: Mixture, Alligation, Replacement
  - Time & Work: Work Efficiency, Pipes & Cisterns
  - Time, Speed & Distance: Speed, Distance, Trains, Boats & Streams
  - Algebra: Algebraic Identities, Surds, Linear Equations
  - Geometry: Triangle, Quadrilateral, Polygon, Circle
  - Mensuration: 2D Mensuration, 3D Mensuration, Prism, Cone, Cylinder, Sphere, Pyramid
  - Trigonometry: Trigonometric Ratios, Identities, Complementary Angles, Heights & Distances
  - Data Interpretation: Tables, Bar Graph, Pie Chart, Histogram, Frequency Polygon
  - Statistics: Mean, Median, Mode, Standard Deviation
  - Probability: Basic Probability
  - Other (only if a question truly fits none of the above)
- English (use ONLY the category name before the colon as the topic; the words after the colon are just hints):
  - Vocabulary: Synonyms, Antonyms, Homonyms, Word Usage
  - One Word Substitution: Person, Place, Object, Expressions
  - Idioms & Phrases: Idioms, Phrases, Proverbs
  - Spelling: Spelling Correction, Misspelt Words
  - Grammar: Parts of Speech, Noun, Pronoun, Verb, Adjective, Adverb
  - Tenses: Present, Past, Future
  - Articles & Determiners: A, An, The, Determiners
  - Prepositions: Preposition Usage, Sentence Based Prepositions
  - Subject-Verb Agreement: Agreement Rules, Error Detection
  - Error Detection: Spot the Error, Grammatical Errors
  - Sentence Improvement: Sentence Correction, Sentence Improvement
  - Fill in the Blanks: Single Blank, Double Blank
  - Voice: Active Voice, Passive Voice
  - Narration: Direct Speech, Indirect Speech
  - Sentence Arrangement: Para Jumbles, Sentence Rearrangement
  - Cloze Test: Passage Based Fill in the Blanks
  - Reading Comprehension: Passage, Inference, Main Idea, Vocabulary Based Questions
  - Verbal Ability: Sentence Formation, Sentence Completion
  - Other (only if a question truly fits none of the above)

Return ONLY valid JSON, with no extra text or markdown:
{"title":"exam name, date and shift","q":[["Reasoning",1,"Series","full question text exactly as in the paper (use \\n for new lines)",2,2,"correct answer text",["option 1","option 2","option 3","option 4"],3,"Triangle"]]}
Row format: [section, qNo, topic, fullQuestionText, chosenOption (0 = skipped), correctOption, correctAnswerText, [4 option texts], pdfPage, concept].
concept is the specific sub-concept the question tests, picked from the hint words after the colon of the chosen topic (for example topic "Geometry" -> concept "Triangle"; topic "Time & Work" -> concept "Pipes & Cisterns"). Use the exact hint wording, one concept per question; use "" if none fits.
pdfPage is the PDF page number where the question appears (count the cover page as page 1).
Write out any statements, equations or table text that can be read as text. For a comprehension passage, include it only in the first sub-question's text and do not repeat it. For image-based options, use "" as the option text and "Option N" as correctAnswerText. Include every question and skip none. Do not output the candidate's name or roll number.`;

export async function POST(req) {
  const file = (await req.formData()).get("file");
  if (!file || typeof file === "string")
    return Response.json({ error: "No PDF received." }, { status: 400 });
  if (file.size > 14 * 1024 * 1024)
    return Response.json(
      { error: "PDF must be under 14 MB." },
      { status: 400 },
    );

  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  let text;
  try {
    text = await askGemini([
      { inline_data: { mime_type: "application/pdf", data } },
      { text: PROMPT },
    ]);
  } catch (e) {
    return Response.json({ error: e.message }, { status: e.status || 502 });
  }

  try {
    const json = JSON.parse(
      text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
    );
    const q = json.q.filter(
      (r) =>
        Array.isArray(r) &&
        r.length >= 7 &&
        Number.isInteger(r[1]) &&
        Number.isInteger(r[4]) &&
        Number.isInteger(r[5]),
    );
    if (!q.length) throw new Error("empty");
    q.forEach((r) => {
      r[7] = Array.isArray(r[7])
        ? [...r[7], "", "", "", ""].slice(0, 4).map(String)
        : null;
      r[8] = Number.isInteger(r[8]) ? r[8] : null;
      r[9] = typeof r[9] === "string" ? r[9].trim().slice(0, 60) : "";
      r.length = 10;
    });
    return Response.json({ title: json.title, q });
  } catch {
    return Response.json(
      {
        error:
          "Could not read the paper data. Is this an SSC response-sheet PDF? Please try again.",
      },
      { status: 422 },
    );
  }
}
