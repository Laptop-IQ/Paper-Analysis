"use client";
// Renders a PDF page in the browser (pdf.js from a CDN), asks the AI where the
// question's figure is, and crops that region out as an image.
const CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
let libPromise = null;
const docs = new Map();

function loadLib() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  libPromise ||= new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = CDN + "pdf.min.js";
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = CDN + "pdf.worker.min.js"; res(window.pdfjsLib); };
    s.onerror = () => { libPromise = null; rej(new Error("Could not load the PDF viewer library (check your internet).")); };
    document.head.appendChild(s);
  });
  return libPromise;
}

async function getDoc(url) {
  if (!docs.has(url)) {
    const lib = await loadLib();
    docs.set(url, lib.getDocument(url).promise);
  }
  return docs.get(url);
}

async function renderPage(url, pageNo) {
  const pdf = await getDoc(url);
  if (pageNo < 1 || pageNo > pdf.numPages) throw new Error("Page number not found in the PDF.");
  const page = await pdf.getPage(pageNo);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(3, 1600 / base.width) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height);
  const g = canvas.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: g, viewport }).promise;
  return canvas;
}

// One AI call for all `rows` on `pageNo`. Returns one cropped image (data URL) or null per row.
export async function extractFigures(pdfUrl, pageNo, rows) {
  const full = await renderPage(pdfUrl, pageNo);

  // smaller copy for the AI
  const sc = Math.min(1, 1200 / full.width);
  const small = document.createElement("canvas");
  small.width = Math.round(full.width * sc); small.height = Math.round(full.height * sc);
  small.getContext("2d").drawImage(full, 0, 0, small.width, small.height);

  const res = await fetch("/api/extract-figure", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      image: small.toDataURL("image/jpeg", 0.8), page: pageNo,
      items: rows.map((r) => ({ no: r.no, section: r.section, text: r.text })),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "AI could not process this page."), { quota: res.status === 429 });

  return data.results.map((hit) => {
    if (!hit.found) return null;
    const [y1, x1, y2, x2] = hit.box;
    const pad = 0.012;
    const sx = Math.max(0, (x1 / 1000 - pad) * full.width), sy = Math.max(0, (y1 / 1000 - pad) * full.height);
    const sw = Math.min(full.width - sx, ((x2 - x1) / 1000 + 2 * pad) * full.width);
    const sh = Math.min(full.height - sy, ((y2 - y1) / 1000 + 2 * pad) * full.height);
    const k = Math.min(1, 1000 / Math.max(sw, sh));
    const out = document.createElement("canvas");
    out.width = Math.round(sw * k); out.height = Math.round(sh * k);
    out.getContext("2d").drawImage(full, sx, sy, sw, sh, 0, 0, out.width, out.height);
    return out.toDataURL("image/jpeg", 0.85);
  });
}

export async function extractFigure(pdfUrl, r) {
  if (!pdfUrl || !r.page) throw new Error("PDF page is not known for this question.");
  const [img] = await extractFigures(pdfUrl, r.page, [r]);
  if (!img) throw new Error("AI could not find a figure for this question on that page.");
  return img;
}
