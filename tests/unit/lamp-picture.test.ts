import { describe, expect, it } from "vitest";
import { FIRST_LIGHT } from "@/config/lamp";
import { cutOut, type Pixels } from "@/features/lamp/cut-out";
import { readShape, relight } from "@/features/lamp/relight";

type Rgb = [number, number, number];

function picture(width: number, height: number, color: (x: number, y: number) => Rgb): Pixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) data.set([...color(x, y), 255], (y * width + x) * 4);
  }
  return { data, width, height };
}

const PAPER: Rgb = [244, 244, 242];
const isIn = (x: number, y: number, left: number, top: number, right: number, bottom: number) =>
  x >= left && x <= right && y >= top && y <= bottom;

/** An orange bottle with a paper-white label, standing on a soft shadow. */
const bottle = picture(60, 80, (x, y) => {
  if (isIn(x, y, 25, 30, 35, 40)) return PAPER;
  if (isIn(x, y, 20, 10, 40, 69)) return [230, 110, 40];
  return isIn(x, y, 14, 66, 46, 72) ? [212, 212, 210] : PAPER;
});

describe("cutting out the product", () => {
  it("removes the paper and the shadow, and crops to the product", () => {
    const { width, height } = cutOut(bottle);
    expect({ width, height }).toEqual({ width: 21, height: 60 });
  });

  it("keeps a label that has the colour of the paper", () => {
    const { data, width } = cutOut(bottle);
    const middleOfLabel = (25 * width + 10) * 4;
    expect([...data.subarray(middleOfLabel, middleOfLabel + 4)]).toEqual([...PAPER, 255]);
  });

  it("keeps a label of that colour even when it reaches both sides of the product", () => {
    const banded = picture(60, 80, (x, y) => {
      if (isIn(x, y, 27, 38, 33, 40)) return [20, 20, 20]; // Print on the label.
      if (isIn(x, y, 20, 30, 40, 50)) return PAPER;
      if (isIn(x, y, 26, 4, 34, 9)) return [60, 60, 60]; // The cap.
      return isIn(x, y, 20, 10, 40, 69) ? [230, 110, 40] : PAPER;
    });
    const { data, width, height } = cutOut(banded);
    expect({ width, height }).toEqual({ width: 21, height: 66 });
    for (let y = 26; y <= 46; y++) expect(data[y * width * 4 + 3]).toBe(255);
    expect(data[3]).toBe(0); // Beside the cap there is still nothing.
  });

  it("leaves a picture with a busy background whole", () => {
    const busy = picture(40, 40, (x, y) => [(x * 37) % 255, (y * 53) % 255, ((x + y) * 29) % 255]);
    expect(cutOut(busy)).toBe(busy);
  });

  it("leaves a picture of nothing but paper whole", () => {
    const empty = picture(20, 20, () => PAPER);
    expect(cutOut(empty)).toBe(empty);
  });
});

describe("lighting the product", () => {
  const brightness = (light: typeof FIRST_LIGHT, x: number) => {
    const shape = readShape(cutOut(bottle), false);
    const { width, height, data } = shape.product;
    const out = new Uint8ClampedArray(data.length);
    relight(shape, light, out);
    const at = ((height >> 1) * width + x) * 4;
    return out[at] + out[at + 1] + out[at + 2];
  };

  it("is brighter on the side of the lamp", () => {
    const left = { ...FIRST_LIGHT, x: -0.8, y: 0.5 };
    expect(brightness(left, 2)).toBeGreaterThan(brightness(left, 18) * 2);
    const right = { ...left, x: 0.8 };
    expect(brightness(right, 18)).toBeGreaterThan(brightness(right, 2) * 2);
  });

  it("gets darker when the lamp is turned down", () => {
    expect(brightness({ ...FIRST_LIGHT, power: 0.4 }, 4)).toBeLessThan(brightness({ ...FIRST_LIGHT, power: 1 }, 4));
  });
});
