"use client";
import { useEffect, useState } from "react";

// Images/diagrams the student adds to a question. Stored in this browser only,
// downscaled so many of them fit in localStorage.
const KEY = "questionImages";
export const getQImage = (id) => read()[id] || "";
export function saveQImage(id, data) {
  const all = read();
  if (data) all[id] = data; else delete all[id];
  localStorage.setItem(KEY, JSON.stringify(all));
  window.dispatchEvent(new Event("qimages-changed"));
}
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };

function compress(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      const g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read this image.")); };
    img.src = url;
  });
}

export function useQImage(id) {
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    setImage(read()[id] || "");
    const on = () => setImage(read()[id] || "");
    window.addEventListener("qimages-changed", on);
    return () => window.removeEventListener("qimages-changed", on);
  }, [id]);

  const save = (data) => saveQImage(id, data);
  const add = async (file) => {
    setError("");
    if (!file || !file.type.startsWith("image/")) return setError("Please choose an image file.");
    try { save(await compress(file)); }
    catch (e) { setError(e.name === "QuotaExceededError" ? "Browser storage is full. Remove some images first." : e.message); }
  };
  const remove = () => { setError(""); try { save(""); } catch {} };
  const setData = (data) => {
    setError("");
    try { save(data); }
    catch (e) { setError(e.name === "QuotaExceededError" ? "Browser storage is full. Remove some images first." : e.message); }
  };
  return { image, add, remove, setData, error, setError };
}
