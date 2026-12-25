import { Anton, Anybody, Cairo, DM_Serif_Display, Schibsted_Grotesk } from "next/font/google";
import type { HeadlineFont } from "@/config/headline";

const wide = Anybody({ subsets: ["latin"], axes: ["wdth"], preload: false });
const grotesk = Schibsted_Grotesk({ subsets: ["latin"], weight: "800", preload: false });
const poster = Anton({ subsets: ["latin"], weight: "400", preload: false });
const serif = DM_Serif_Display({ subsets: ["latin"], weight: "400", preload: false });
const arabic = Cairo({ subsets: ["arabic", "latin"], weight: "800", preload: false });

const withArabic = (family: string) => `${family}, ${arabic.style.fontFamily}, sans-serif`;

/** `style` is written as in CSS's `font`, which a canvas understands too. Every font falls back to the Arabic one, so Arabic text works whichever is chosen. */
export const FONTS: Record<HeadlineFont, { label: string; style: string; family: string }> = {
  wide: { label: "Wide", style: "800 expanded", family: withArabic(wide.style.fontFamily) },
  grotesk: { label: "Classic", style: "800", family: withArabic(grotesk.style.fontFamily) },
  poster: { label: "Poster", style: "400", family: withArabic(poster.style.fontFamily) },
  serif: { label: "Serif", style: "400", family: withArabic(serif.style.fontFamily) },
  arabic: { label: "Arabic", style: "800", family: withArabic(arabic.style.fontFamily) },
};
