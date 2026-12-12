import { ogCard } from "../../lib/ogCard";

export const alt = "Solve a question";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogCard({ kicker: "Solve from a photo", title: "Click a question, get the solution", sub: "Answer, step-by-step working, shortcuts, tricks and a visual concept in Hindi or English." });
}
