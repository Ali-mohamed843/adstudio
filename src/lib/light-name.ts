import { LAMP_COLORS, type Light } from "@/config/lamp";

/** The light in words, such as "Sunset light, low from the left". */
export function lightName({ x, y, color }: Light): string {
  const height = y > 0.85 ? "high " : y < 0.42 ? "low " : "";
  const side = x < -0.25 ? "the left" : x > 0.25 ? "the right" : "the front";
  return `${LAMP_COLORS[color].name}, ${height}from ${side}`;
}
