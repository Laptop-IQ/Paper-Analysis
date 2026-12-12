import { ogCard } from "../lib/ogCard";

export const alt = "Papers";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogCard({ kicker: "SSC exam analysis", title: "Find where your marks go", sub: "Section-wise accuracy, weak topics, spaced revision and photo-to-solution." });
}
