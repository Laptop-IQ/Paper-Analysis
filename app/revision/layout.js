import { pageMeta } from "../../lib/siteMeta";

export const metadata = pageMeta("Revision list", "Your starred questions with notes, saved in this browser for quick revision.", "/revision");

export default function Layout({ children }) {
  return children;
}
