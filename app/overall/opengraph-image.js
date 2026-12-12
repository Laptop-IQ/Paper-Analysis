import { ogCard } from "../../lib/ogCard";

export const alt = "Overall analysis";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogCard({ kicker: "Overall analysis", title: "Every paper, one clear picture", sub: "All your papers combined: accuracy, speed and the topics that cost you marks." });
}
