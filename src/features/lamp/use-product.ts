import { useEffect, useState } from "react";
import { cutOut } from "./cut-out";
import { readShape, type Shape } from "./relight";

/** Large enough to look sharp, small enough to light again for every frame. */
const TALLEST = 560;

async function load(src: string): Promise<Shape> {
  const image = new Image();
  image.crossOrigin = "anonymous"; // Without this the browser won't let the page read the pixels.
  image.src = src;
  await image.decode();
  const scale = Math.min(1, TALLEST / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = new OffscreenCanvas(Math.round(image.naturalWidth * scale), Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  const picture = { data: new Uint8ClampedArray(data), width, height };
  const product = cutOut(picture);
  return readShape(product, product === picture);
}

export type Product = { status: "loading" | "failed" } | { status: "ready"; shape: Shape };

/** The product photo, cut out and ready to be lit. */
export function useProduct(src: string): Product {
  const [loaded, setLoaded] = useState<{ src: string; product: Product } | null>(null);

  useEffect(() => {
    let isCurrent = true;
    const show = (product: Product) => isCurrent && setLoaded({ src, product });
    load(src).then(
      (shape) => show({ status: "ready", shape }),
      () => show({ status: "failed" }),
    );
    return () => {
      isCurrent = false;
    };
  }, [src]);

  return loaded?.src === src ? loaded.product : { status: "loading" };
}
