import { Anton, Cairo, DM_Serif_Display, Schibsted_Grotesk } from "next/font/google";
import type { HeadlineFont } from "@/config/headline";

const grotesk = Schibsted_Grotesk({ subsets: ["latin"], weight: "800", preload: false });
const poster = Anton({ subsets: ["latin"], weight: "400", preload: false });
const serif = DM_Serif_Display({ subsets: ["latin"], weight: "400", preload: false });
const arabic = Cairo({ subsets: ["arabic", "latin"], weight: "800", preload: false });

const withArabic = (family: string) => `${family}, ${arabic.style.fontFamily}, sans-serif`;

/** Every font falls back to the Arabic one, so Arabic text works whichever is chosen. */
export const FONTS: Record<HeadlineFont, { label: string; weight: number; family: string }> = {
  grotesk: { label: "Grotesk", weight: 800, family: withArabic(grotesk.style.fontFamily) },
  poster: { label: "Poster", weight: 400, family: withArabic(poster.style.fontFamily) },
  serif: { label: "Serif", weight: 400, family: withArabic(serif.style.fontFamily) },
  arabic: { label: "Cairo, for Arabic", weight: 800, family: withArabic(arabic.style.fontFamily) },
};
