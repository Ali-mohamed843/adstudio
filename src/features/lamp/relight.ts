import { LAMP_COLORS, type Light } from "@/config/lamp";
import type { Pixels } from "./cut-out";

/** What is left when the lamp is off: a faint green room. */
const ROOM = [0.1, 0.17, 0.135];
/** How far the lamp is held in front of the product. */
const IN_FRONT = 0.5;

export type Shape = { product: Pixels; normals: Float32Array };

/**
 * Guesses the product's shape from its outline. Between its left and right edge every row is
 * read as part of a round body, and near the top and bottom it bends away. A picture that
 * could not be cut out is a flat print.
 */
export function readShape(product: Pixels, isPrint: boolean): Shape {
  const { width, height, data } = product;
  const normals = new Float32Array(width * height * 2);
  if (isPrint) return { product, normals };

  for (let y = 0; y < height; y++) {
    let left = 0;
    let right = width - 1;
    while (left < width && data[(y * width + left) * 4 + 3] < 128) left++;
    while (right > left && data[(y * width + right) * 4 + 3] < 128) right--;
    const across = Math.max(1, right - left);
    const up = 1 - (2 * y) / (height - 1);
    for (let x = left; x <= right; x++) {
      const at = (y * width + x) * 2;
      normals[at] = Math.min(1, Math.max(-1, (2 * (x - left)) / across - 1)) * 0.96;
      normals[at + 1] = up ** 9 * 0.6;
    }
  }
  return { product, normals };
}

/** Writes the product as this lamp shows it into `out`, which has the product's size. */
export function relight({ product, normals }: Shape, light: Light, out: Uint8ClampedArray): void {
  const { width, height, data } = product;
  const lamp = [1, 3, 5].map((from) => parseInt(LAMP_COLORS[light.color].hex.slice(from, from + 2), 16) / 255);

  for (let y = 0, at = 0; y < height; y++) {
    const dy = light.y - (1 - y / height);
    for (let x = 0; x < width; x++, at++) {
      const alpha = data[at * 4 + 3];
      out[at * 4 + 3] = alpha;
      if (alpha === 0) continue;

      const dx = light.x - (x / width - 0.5) * (width / height);
      const nx = normals[at * 2];
      const ny = normals[at * 2 + 1];
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const far = Math.sqrt(dx * dx + dy * dy + IN_FRONT * IN_FRONT);
      const facing = Math.max(0, (nx * dx + ny * dy + nz * IN_FRONT) / far);
      const strength = (light.power * 1.55) / (0.62 + 0.5 * far * far);

      // The bright streak sits where the surface mirrors the lamp towards the eye.
      const halfZ = IN_FRONT / far + 1;
      const half = Math.sqrt((dx / far) ** 2 + (dy / far) ** 2 + halfZ * halfZ);
      const mirror = Math.max(0, (nx * dx) / far + (ny * dy) / far + nz * halfZ) / half;
      const streak = mirror ** 60 * strength * 60;

      for (let c = 0; c < 3; c++) {
        out[at * 4 + c] = data[at * 4 + c] * (ROOM[c] + lamp[c] * facing * strength) + lamp[c] * streak;
      }
    }
  }
}
