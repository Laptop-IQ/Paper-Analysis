import { SITE_DESC, SITE_NAME } from "../lib/siteMeta";

export default function manifest() {
  return {
    name: `${SITE_NAME}: SSC paper analysis`,
    short_name: SITE_NAME,
    description: SITE_DESC,
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fafaf9",
    theme_color: "#ffffff",
    categories: ["education"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Solve a question", url: "/solve", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Revision", url: "/revision", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
