import { z } from "zod";
import type { AdFormatId } from "./ads";

/** The shape of a saved headline, shared by the editor and the server. */
export const HEADLINE_MAX = 120;
export const HEADLINE_FONTS = ["wide", "poster", "serif", "arabic", "grotesk"] as const;
export type HeadlineFont = (typeof HEADLINE_FONTS)[number];

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const percent = z.number().min(0).max(100);

/** Where the text sits in one format. Values are percentages, so they hold at any size. */
const placementSchema = z.object({
  /** Centre of the text. */
  x: percent,
  y: percent,
  /** Text size, as a share of the picture's shorter side. */
  size: z.number().min(3).max(20),
});

export const headlineSchema = z.object({
  text: z.string().max(HEADLINE_MAX),
  font: z.enum(HEADLINE_FONTS),
  color: hex,
  /** Null for no box behind the text. */
  background: hex.nullable(),
  align: z.enum(["left", "center", "right"]),
  /** Words and style are shared by all formats; each format has its own place and size. */
  placement: z.object({ SQUARE: placementSchema, PORTRAIT: placementSchema, LANDSCAPE: placementSchema }),
});

export type Headline = z.infer<typeof headlineSchema>;
export type Placement = z.infer<typeof placementSchema>;

const top: Placement = { x: 50, y: 14, size: 9 };

export const EMPTY_HEADLINE: Headline = {
  text: "",
  font: "wide",
  color: "#fff7e8",
  background: null,
  align: "center",
  placement: { SQUARE: top, PORTRAIT: top, LANDSCAPE: top } satisfies Record<AdFormatId, Placement>,
};
