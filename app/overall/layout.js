import { pageMeta } from "../../lib/siteMeta";

export const metadata = pageMeta("Overall analysis", "All your papers combined: section-wise accuracy, speed and the topics that cost you marks.", "/overall");

export default function Layout({ children }) {
  return children;
}
