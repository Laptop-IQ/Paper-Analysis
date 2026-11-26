"use client";
import { useSyncExternalStore } from "react";

// Bookmarked questions + notes, saved in this browser. Shared across all pages.
const KEY = "bookmarks";
const EMPTY = {};
const subs = new Set();
let cache = null;

const read = () => {
  if (cache === null) {
    try { cache = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { cache = {}; }
  }
  return cache;
};
const write = (next) => {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  subs.forEach((f) => f());
};

export const bmKey = (r) => `${r.pid}|${r.section}|${r.no}`;

export function useBookmarks() {
  const map = useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, read, () => EMPTY);
  return {
    map,
    toggle: (k) => {
      const n = { ...read() };
      if (n[k]) delete n[k]; else n[k] = { note: "" };
      write(n);
    },
    setNote: (k, note) => write({ ...read(), [k]: { ...read()[k], note } }),
  };
}
