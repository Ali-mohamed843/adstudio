import { LAMP_COLORS, LAMP_REACH, type Light } from "@/config/lamp";

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const degrees = (radians: number) => (radians * 180) / Math.PI;

export function placeLight(light: Light, x: number, y: number): Light {
  return {
    ...light,
    x: between(x, -LAMP_REACH.x, LAMP_REACH.x),
    y: between(y, LAMP_REACH.low, LAMP_REACH.high),
  };
}

/** The light in words, such as "Sunset light, low from the left". */
export function lightName({ x, y, color }: Light): string {
  const height = y > 0.85 ? "high " : y < 0.42 ? "low " : "";
  const side = x < -0.25 ? "the left" : x > 0.25 ? "the right" : "the front";
  return `${LAMP_COLORS[color].name}, ${height}from ${side}`;
}

/** Part of the way from one light to another, so a shaky hand gives a calm light. */
export function easeLight(from: Light, to: Light, share: number): Light {
  const x = from.x + (to.x - from.x) * share;
  const y = from.y + (to.y - from.y) * share;
  const power = from.power + (to.power - from.power) * share;
  const arrived = Math.hypot(to.x - x, to.y - y) < 0.002 && Math.abs(to.power - power) < 0.005;
  return arrived ? to : { x, y, power, color: to.color };
}

/** Everything lamp.module.css needs to place the lamp, its beam and the shadow. */
export function lightStyle({ x, y, color, power }: Light): Record<`--${string}`, string> {
  const rise = y - 0.55;
  // A low lamp throws a long shadow, away from itself.
  const long = 0.16 + 0.24 * (LAMP_REACH.high - y);
  return {
    "--x": x.toFixed(4),
    "--y": y.toFixed(4),
    "--light": LAMP_COLORS[color].hex,
    "--power": power.toFixed(3),
    "--reach": Math.hypot(x, rise).toFixed(4),
    "--aim": `${degrees(Math.atan2(rise, -x)).toFixed(2)}deg`,
    "--roll": `${(x * 24).toFixed(2)}deg`,
    "--long": long.toFixed(4),
    "--lean": `${degrees(Math.atan((x * (1.5 - y * 0.7) * 0.47) / long)).toFixed(2)}deg`,
  };
}
