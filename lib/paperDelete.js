import { deletePdf } from "./pdfStore";
import { countBookmarks, purgeBookmarks } from "./useBookmarks";

// Ek paper se jude saare browser-side data ke keys "<paperId>|..." se shuru hote hain.
const readJ = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k) || "{}");
  } catch {
    return {};
  }
};
const mine = (o, pid) => Object.keys(o).filter((k) => k.startsWith(`${pid}|`));
const strip = (store, pid) => {
  const o = readJ(store);
  const ks = mine(o, pid);
  if (!ks.length) return;
  ks.forEach((k) => delete o[k]);
  try {
    localStorage.setItem(store, JSON.stringify(o));
  } catch {}
};

// Delete se pehle dikhane ke liye: kya-kya hat jaayega.
export const countPaperData = (pid) => ({
  bookmarks: countBookmarks(pid),
  images: mine(readJ("questionImages"), pid).length,
  explanations: mine(readJ("explainCache"), pid).length,
});

// Asli safai (PDF file + bookmarks/notes + images + AI explanations + Hindi translations).
export function purgePaperData(pid) {
  deletePdf(pid).catch(() => {});
  purgeBookmarks(pid);
  strip("questionImages", pid);
  window.dispatchEvent(new Event("qimages-changed"));
  strip("explainCache", pid);
  strip("hiCache", pid);
  strip("qTimeline", pid);
}
