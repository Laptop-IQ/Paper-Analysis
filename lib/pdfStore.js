"use client";
import { useEffect, useState } from "react";

// Uploaded PDFs are kept in the browser (IndexedDB) so links can jump to a page later.
const open = () =>
  new Promise((res, rej) => {
    const r = indexedDB.open("paperPdfs", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
const run = async (mode, fn) => {
  const db = await open();
  return new Promise((res, rej) => {
    const tx = db.transaction("files", mode);
    const rq = fn(tx.objectStore("files"));
    tx.oncomplete = () => res(rq?.result);
    tx.onerror = () => rej(tx.error);
  });
};
export const savePdf = (id, blob) => run("readwrite", (s) => s.put(blob, id));
export const deletePdf = (id) => run("readwrite", (s) => s.delete(id));
export const getPdf = (id) => run("readonly", (s) => s.get(id));

// Built-in papers use paper.pdf (a path in /public); uploaded ones use a blob URL.
export function usePdfUrl(paper) {
  const [url, setUrl] = useState(paper?.pdf || null);
  useEffect(() => {
    if (!paper) return;
    if (paper.pdf) { setUrl(paper.pdf); return; }
    let dead = false;
    setUrl(null);
    getPdf(paper.id).then((b) => { if (b && !dead) setUrl(URL.createObjectURL(b)); }).catch(() => {});
    return () => { dead = true; };
  }, [paper?.id, paper?.pdf]);
  return url;
}
