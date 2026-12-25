import { z } from "zod";

/**
 * Phone Lamp: a phone held in the hand is the light on the product. This is a first test of
 * how that feels. The link lives in the memory of one server, so it is open only while
 * developing; everywhere else its pages answer "not found".
 */
export const LAMP_IS_OPEN = process.env.NODE_ENV !== "production";

/** Phones share how they move only with a secure page, which scripts/phone-link.ts serves here. */
export const PHONE_LINK_PORT = 3443;

export const LAMP_COLORS = [
  { name: "Morning light", hex: "#ffdc7a" },
  { name: "Daylight", hex: "#fff6e2" },
  { name: "Sunset light", hex: "#ff9446" },
  { name: "Pink light", hex: "#ff9fe0" },
  { name: "Lime light", hex: "#c8ff2e" },
] as const;

/** How far the lamp can go. One unit is the height of the product, measured from where it stands. */
export const LAMP_REACH = { x: 1.15, low: 0.12, high: 1.25 } as const;

export const lightSchema = z.object({
  /** Left of the product is negative. */
  x: z.number().min(-LAMP_REACH.x).max(LAMP_REACH.x),
  y: z.number().min(LAMP_REACH.low).max(LAMP_REACH.high),
  /** A place in LAMP_COLORS. */
  color: z.number().int().min(0).max(LAMP_COLORS.length - 1),
  power: z.number().min(0.35).max(1),
});

export type Light = z.infer<typeof lightSchema>;

export const FIRST_LIGHT: Light = { x: -0.72, y: 0.34, color: 2, power: 0.95 };

/** A phone that has been quiet for this long is gone. It says something at least every PHONE_SPEAKS_MS. */
export const PHONE_GONE_MS = 4_000;
export const PHONE_SPEAKS_MS = 1_500;
