// AI se aaye SVG ko safe banao: script, external links, event handlers sab hata do.
// (Client me bhi ye <img> me dikhta hai, jahan scripts chalti hi nahi; ye double safety hai.)
export function sanitizeSvg(raw) {
  if (typeof raw !== "string") return null;
  let s = raw.trim().replace(/^```(?:svg|xml)?\s*|```$/g, "").trim();
  if (!/^<svg[\s>]/i.test(s) || s.length > 60000) return null;
  s = s
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|foreignObject|iframe|object|embed|style)\b[^>]*?\/>/gi, "")
    .replace(/<(script|foreignObject|iframe|object|embed|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<\/?(script|foreignObject|iframe|object|embed|style)\b[^>]*>/gi, "")
    .replace(/<\/?(image|use|a|animate|set|animateTransform|animateMotion)\b[^>]*>/gi, "") // sirf tag hatao, andar ka text rakho
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s(?:xlink:)?href\s*=\s*("[^"]*"|'[^']*')/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/url\(\s*['"]?(?!#)[^)]*\)/gi, "none");
  if (!/\sxmlns=/.test(s.slice(0, 200))) s = s.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  return s;
}
