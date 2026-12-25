import { expect, it } from "vitest";
import { AD_FORMATS } from "@/config/ads";
import { isRightToLeft, layoutText } from "@/features/export/layout-text";

/** Every letter is 0.6 of the text size wide. */
const measure = (text: string, px: number) => [...text].length * px * 0.6;
const texts = ["Sale", "Summer in a bottle, all day long", "W".repeat(120), "one two ".repeat(15), "a\nb\nc\nd\ne\nf\ng\nh"];

it("keeps every headline fully inside every format, wherever it is placed", () => {
  for (const picture of Object.values(AD_FORMATS)) {
    for (const text of texts) {
      for (const [x, y] of [[0, 0], [100, 100], [50, 50], [0, 100]]) {
        const { box, lines, fontPx, padding } = layoutText(text, { x, y, size: 20 }, picture, measure);
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.top).toBeGreaterThanOrEqual(0);
        expect(box.left + box.width).toBeLessThanOrEqual(picture.width);
        expect(box.top + box.height).toBeLessThanOrEqual(picture.height);
        for (const line of lines) expect(measure(line, fontPx) + 2 * padding).toBeLessThanOrEqual(box.width + 0.001);
        expect(lines.join("").replace(/\s/g, "")).toBe(text.replace(/\s/g, "")); // No letter is lost.
      }
    }
  }
});

it("uses the chosen size when the text fits", () => {
  expect(layoutText("Sale", { x: 50, y: 50, size: 10 }, { width: 1000, height: 1000 }, measure).fontPx).toBe(100);
});

it("recognises right-to-left text by its first letter", () => {
  expect(isRightToLeft("خصم 50%")).toBe(true);
  expect(isRightToLeft("50% خصم")).toBe(true);
  expect(isRightToLeft("Solara خصم")).toBe(false);
  expect(isRightToLeft("")).toBe(false);
});
