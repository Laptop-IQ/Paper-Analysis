import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Sans_Devanagari, Noto_Serif_Devanagari, Source_Serif_4 } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Editorial serif: brand, headings, numbers aur question text ke liye.
const sourceSerif = Source_Serif_4({ variable: "--font-source-serif", subsets: ["latin"], display: "swap" });
// Hindi (Devanagari) ke liye saaf, ek jaisi fonts (pehle system ka random fallback dikhta tha).
const devaSans = Noto_Sans_Devanagari({ variable: "--font-deva-sans", subsets: ["devanagari"], display: "swap" });
const devaSerif = Noto_Serif_Devanagari({ variable: "--font-deva-serif", subsets: ["devanagari"], display: "swap" });

export const metadata: Metadata = {
  title: "PaperLab · SSC Paper Analysis",
  description: "SSC response-sheet analysis and AI-powered PDF document creation.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${devaSans.variable} ${devaSerif.variable} ${sourceSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
