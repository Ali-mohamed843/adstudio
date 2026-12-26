import "server-only";
import OpenAI, { APIConnectionTimeoutError, APIError, toFile } from "openai";
import { env } from "@/server/config/env";

/**
 * The only place that talks to an image model. The rest of the app sees one function, so
 * tests and interface work can use the free stand-in.
 */
export type ImageRequest = {
  /** "draft" is the fast model for first variations, "detail" the precise one for edits. */
  model: "draft" | "detail";
  prompt: string;
  /** PNG files. The first one is the image to work from. */
  images: Buffer[];
  /** Change only the transparent areas of the first image, which already has the final size. */
  fillTransparent?: boolean;
  width: number;
  height: number;
};

export type ImageProvider = (request: ImageRequest) => Promise<Buffer>;

/** A failure with a message that is safe and useful to show. */
export class ImageError extends Error {}

const MODELS = { draft: "gpt-image-2.6-flare", detail: "gpt-image-2.6-sunburst" };
/** For one image, with every retry. */
const PROVIDER_TIMEOUT_MS = 200_000;
const ATTEMPTS = 3;

/** Refused before any work was done, so asking again can't be billed twice. An empty account stays empty. */
const isBusy = (cause: unknown): cause is APIError =>
  cause instanceof APIError && cause.status === 429 && cause.code !== "insufficient_quota";

/** What the service asks for, or a few seconds with a random part, so parallel images don't return together. */
function waitMs(cause: APIError, attempt: number): number {
  const seconds = Number.parseFloat(cause.headers?.get("retry-after") ?? "");
  return Number.isNaN(seconds) ? attempt * 3_000 + Math.random() * 2_000 : seconds * 1_000;
}

/** Waits and asks again while the service is busy, as long as an answer can still arrive in time. */
async function whileBusy<T>(ask: (timeout: number) => Promise<T>): Promise<T> {
  const stopAt = Date.now() + PROVIDER_TIMEOUT_MS;
  for (let attempt = 1; ; attempt++) {
    try {
      return await ask(stopAt - Date.now());
    } catch (cause) {
      if (attempt === ATTEMPTS || !isBusy(cause)) throw cause;
      const wait = waitMs(cause, attempt);
      if (Date.now() + wait > stopAt - PROVIDER_TIMEOUT_MS / 2) throw cause; // An image needs this long.
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}

function explain(cause: unknown): ImageError {
  if (cause instanceof APIConnectionTimeoutError) return new ImageError("The image took too long.");
  if (cause instanceof APIError) {
    if (cause.code === "moderation_blocked") {
      return new ImageError("The image service declined this description. Reword it and try again.");
    }
    if (isBusy(cause)) return new ImageError("The image service is busy. Try again in a minute.");
  }
  return new ImageError("The image service had a problem.");
}

function openAiProvider(apiKey: string): ImageProvider {
  // The SDK would also repeat requests that timed out or failed halfway, which may have been billed.
  const client = new OpenAI({ apiKey, maxRetries: 0 });

  return async ({ model, prompt, images, fillTransparent, width, height }) => {
    try {
      const files = await Promise.all(
        images.map((data, i) => toFile(data, `image-${i}.png`, { type: "image/png" })),
      );
      const input = {
        model: MODELS[model],
        prompt,
        image: files,
        // The mask marks what to edit by its transparent areas, so the image is its own mask.
        mask: fillTransparent ? files[0] : undefined,
        size: `${width}x${height}`,
        quality: "medium",
        output_format: "png",
        n: 1,
      } as const;
      const result = await whileBusy((timeout) => client.images.edit(input, { timeout }));
      console.info("generation.usage", { model: MODELS[model], size: `${width}x${height}`, usage: result.usage });
      const data = result.data?.[0]?.b64_json;
      if (!data) throw new Error("The response had no image.");
      return Buffer.from(data, "base64");
    } catch (cause) {
      // Status and code only: the message can repeat the user's text.
      const { status, code } = cause instanceof APIError ? cause : { status: undefined, code: undefined };
      console.error("generation.provider_failed", { name: (cause as Error).name, status, code });
      throw explain(cause);
    }
  };
}

const fakeProvider: ImageProvider = async ({ images }) => {
  await new Promise((resolve) => setTimeout(resolve, 1500));
  return images[0];
};

/** Throws when the service is not configured. Call it before taking credits. */
export function getImageProvider(): ImageProvider {
  const config = env.images();
  if (config.IMAGE_PROVIDER === "openai") return openAiProvider(config.OPENAI_API_KEY);
  if (process.env.NODE_ENV === "production") throw new Error("The fake image provider is for development only.");
  return fakeProvider;
}
