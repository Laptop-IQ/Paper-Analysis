// Builds sections, weak points and a study plan from the question rows.
const FULL = {
  Reasoning: "General Intelligence & Reasoning",
  "General Awareness": "General Awareness",
  Quant: "Quantitative Aptitude",
  English: "English Comprehension",
};

export function buildPaper(title, q, marks = { right: 2, wrong: 0.5 }) {
  const lost = [];
  const sections = [...new Set(q.map((r) => r[0]))].map((name) => {
    const by = {};
    q.filter((r) => r[0] === name).forEach((r) => {
      const t = (by[r[2]] ||= { w: [], s: [] });
      if (r[4] === 0) t.s.push(r[1]);
      else if (r[4] !== r[5]) t.w.push(r[1]);
    });
    const weak = Object.entries(by)
      .filter(([, t]) => t.w.length || t.s.length)
      .sort((a, b) => b[1].w.length + b[1].s.length - (a[1].w.length + a[1].s.length));
    weak.forEach(([topic, t]) => lost.push({ name, topic, n: t.w.length + t.s.length }));
    const notes = weak.map(([topic, t]) =>
      `${topic}: ` + [
        t.w.length && `${t.w.length} wrong (Q${t.w.join(", Q")})`,
        t.s.length && `${t.s.length} skipped (Q${t.s.join(", Q")})`,
      ].filter(Boolean).join(", ")
    );
    return { name, full: FULL[name] || name, notes: notes.length ? notes : ["No weak points here. Everything was correct."] };
  });

  const skipped = q.filter((r) => r[4] === 0).length;
  const plan = lost.sort((a, b) => b.n - a.n).slice(0, 4)
    .map((l) => `${l.topic} (${l.name}): marks lost on ${l.n} question${l.n > 1 ? "s" : ""}. Revise this first.`);
  if (skipped) plan.push(`${skipped} questions were skipped. Do timed practice on the ones you could have solved.`);
  return { title, marks, sections, plan, q };
}
