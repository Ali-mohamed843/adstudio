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
export const PROVIDER_TIMEOUT_MS = 200_000;

function explain(cause: unknown): ImageError {
  if (cause instanceof APIConnectionTimeoutError) return new ImageError("The image took too long.");
  if (cause instanceof APIError) {
    if (cause.code === "moderation_blocked") {
      return new ImageError("The image service declined this description. Reword it and try again.");
    }
    if (cause.status === 429) return new ImageError("The image service is busy. Try again in a minute.");
  }
  return new ImageError("The image service had a problem.");
}

function openAiProvider(apiKey: string): ImageProvider {
  // No automatic retries: a request that timed out may already have been billed.
  const client = new OpenAI({ apiKey, maxRetries: 0, timeout: PROVIDER_TIMEOUT_MS });

  return async ({ model, prompt, images, fillTransparent, width, height }) => {
    try {
      const files = await Promise.all(
        images.map((data, i) => toFile(data, `image-${i}.png`, { type: "image/png" })),
      );
      const result = await client.images.edit({
        model: MODELS[model],
        prompt,
        image: files,
        // The mask marks what to edit by its transparent areas, so the image is its own mask.
        mask: fillTransparent ? files[0] : undefined,
        size: `${width}x${height}`,
        quality: "medium",
        output_format: "png",
        n: 1,
      });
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
