import { ogCard } from "../../lib/ogCard";

export const alt = "Study plan";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogCard({ kicker: "Study plan", title: "A plan built from your mistakes", sub: "Topics that come most and where you are weakest, in the order to study them." });
}
