import { ogCard } from "../../lib/ogCard";

export const alt = "Revision";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogCard({ kicker: "Revision list", title: "Revise only what matters", sub: "Starred questions with your own notes, saved in your browser." });
}
