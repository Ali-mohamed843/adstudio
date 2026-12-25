import { AD_FORMATS, type AdFormatId } from "@/config/ads";
import type { Headline } from "@/config/headline";
import { FONTS } from "./fonts";
import { isRightToLeft, layoutText } from "./layout-text";

/**
 * The only code that draws an ad. The preview and the downloaded file both come from here,
 * at the same resolution, so the file always matches the screen.
 */
export async function loadPicture(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.crossOrigin = "anonymous"; // Without this the browser refuses to export the canvas.
  image.src = url;
  await image.decode();
  return image;
}

export type Pictures = (format: AdFormatId) => Promise<HTMLImageElement>;

/** Loads each format's picture once. After a failure, the next ask tries again. */
export function pictureLoader(urls: Record<AdFormatId, string>): Pictures {
  const known = new Map<AdFormatId, Promise<HTMLImageElement>>();
  return (format) => {
    const loading = known.get(format) ?? loadPicture(urls[format]);
    known.set(format, loading);
    loading.catch(() => known.delete(format));
    return loading;
  };
}

export async function loadFont(headline: Headline): Promise<void> {
  const { style, family } = FONTS[headline.font];
  if (headline.text.trim()) await document.fonts.load(`${style} 40px ${family}`, headline.text);
}

export function drawAd(
  canvas: HTMLCanvasElement,
  input: { picture: HTMLImageElement; format: AdFormatId; headline: Headline },
): void {
  const { picture, format, headline } = input;
  const { width, height } = AD_FORMATS[format];
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  context.drawImage(picture, 0, 0, width, height);
  if (!headline.text.trim()) return;

  const { style, family } = FONTS[headline.font];
  const setFontSize = (px: number) => (context.font = `${style} ${px}px ${family}`);
  const layout = layoutText(headline.text, headline.placement[format], { width, height }, (text, px) => {
    setFontSize(px);
    return context.measureText(text).width;
  });
  const { box, padding, lineHeight } = layout;

  if (headline.background) {
    context.fillStyle = headline.background;
    context.beginPath();
    context.roundRect(box.left, box.top, box.width, box.height, padding * 0.6);
    context.fill();
  } else {
    // Keeps the words readable on a bright or busy part of the photo.
    context.shadowColor = "rgb(10 26 19 / 0.6)";
    context.shadowBlur = layout.fontPx * 0.3;
    context.shadowOffsetY = layout.fontPx * 0.03;
  }

  setFontSize(layout.fontPx);
  context.fillStyle = headline.color;
  context.textBaseline = "middle";
  context.textAlign = headline.align;
  context.direction = isRightToLeft(headline.text) ? "rtl" : "ltr";
  const x = {
    left: box.left + padding,
    center: box.left + box.width / 2,
    right: box.left + box.width - padding,
  }[headline.align];
  layout.lines.forEach((line, i) => context.fillText(line, x, box.top + padding + (i + 0.5) * lineHeight));
}

export type FileType = "png" | "jpg";

export function toFile(canvas: HTMLCanvasElement, type: FileType): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The browser could not create the file."))),
      type === "png" ? "image/png" : "image/jpeg",
      0.92,
    ),
  );
}
