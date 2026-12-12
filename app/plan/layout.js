import { pageMeta } from "../../lib/siteMeta";

export const metadata = pageMeta("Study plan", "A study plan built from your papers: the topics that come most and where you are weakest.", "/plan");

export default function Layout({ children }) {
  return children;
}
