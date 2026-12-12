// Single source of truth for share/SEO metadata.
// Set NEXT_PUBLIC_SITE_URL (e.g. https://paperlab.example.com) in production so share links resolve.
export const SITE_NAME = "PaperLab";
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
export const SITE_DESC =
  "Analyse your SSC response sheet section by section, find weak topics, revise with spaced repetition and solve any question from a photo.";

export function pageMeta(title, description, path) {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title: `${title} | ${SITE_NAME}`, description, url: path, siteName: SITE_NAME, type: "website", locale: "en_IN" },
    twitter: { card: "summary_large_image", title: `${title} | ${SITE_NAME}`, description },
  };
}
