import type { Placement } from "@/config/headline";

/**
 * Works out line breaks, text size and position. Pure: measuring is passed in, so the
 * rule "the headline is always fully visible" can be tested without a browser.
 */
export type TextLayout = {
  lines: string[];
  fontPx: number;
  lineHeight: number;
  padding: number;
  box: { left: number; top: number; width: number; height: number };
};

type Measure = (text: string, fontPx: number) => number;
type Size = { width: number; height: number };

const MARGIN = 0.04;
const LINE_HEIGHT = 1.2;
const PADDING = 0.35;
const SMALLEST_PX = 8;

function wrap(text: string, maxWidth: number, width: (line: string) => number): string[] {
  return text.split("\n").flatMap((paragraph) => {
    const lines: string[] = [];
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const longer = line ? `${line} ${word}` : word;
      if (line && width(longer) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = longer;
      }
    }
    return [...lines, line];
  });
}

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

export function layoutText(text: string, at: Placement, picture: Size, measure: Measure): TextLayout {
  const margin = Math.min(picture.width, picture.height) * MARGIN;
  const room = { width: picture.width - 2 * margin, height: picture.height - 2 * margin };

  let fontPx = (at.size / 100) * Math.min(picture.width, picture.height);
  for (;;) {
    const size = fontPx;
    const padding = size * PADDING;
    const lines = wrap(text.trim(), room.width - 2 * padding, (line) => measure(line, size));
    const lineHeight = size * LINE_HEIGHT;
    const width = Math.max(...lines.map((line) => measure(line, size))) + 2 * padding;
    const height = lines.length * lineHeight + 2 * padding;

    // A long word or too many lines: use smaller text rather than cutting it off.
    if ((width > room.width || height > room.height) && fontPx > SMALLEST_PX) {
      fontPx = Math.max(fontPx * 0.93, SMALLEST_PX);
      continue;
    }
    const left = clamp((at.x / 100) * picture.width - width / 2, margin, picture.width - margin - width);
    const top = clamp((at.y / 100) * picture.height - height / 2, margin, picture.height - margin - height);
    return { lines, fontPx, lineHeight, padding, box: { left, top, width, height } };
  }
}

/** True when the first letter belongs to a right-to-left script such as Arabic or Hebrew. */
export function isRightToLeft(text: string): boolean {
  return /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(text);
}
