import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { env } from "@/server/config/env";

/**
 * The only place that talks to Cloudinary. Every image is stored as `authenticated`: its
 * URL works only with a signature made here, because product photos are often unreleased.
 */
const TYPE = "authenticated";

function client() {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = env.cloudinary();
  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });
  return cloudinary;
}

export type SignedUpload = { url: string; fields: Record<string, string>; publicId: string };

/** Permission to upload one file to one fixed address. Cloudinary rejects it after an hour. */
export function signUpload(publicId: string, formats: readonly string[]): SignedUpload {
  const { cloud_name, api_key, api_secret } = client().config();
  const signed = {
    allowed_formats: formats.join(","),
    overwrite: "false",
    public_id: publicId,
    timestamp: String(Math.floor(Date.now() / 1000)),
    type: TYPE,
  };
  return {
    url: `https://api.cloudinary.com/v1_1/${cloud_name}/image/upload`,
    fields: {
      ...signed,
      api_key: api_key!,
      signature: cloudinary.utils.api_sign_request(signed, api_secret!),
    },
    publicId,
  };
}

export type StoredImage = {
  version: string;
  format: string;
  width: number;
  height: number;
  bytes: number;
};

/** What Cloudinary actually holds, or null when nothing was uploaded to this address. */
export async function readImage(publicId: string): Promise<StoredImage | null> {
  try {
    const image = await client().api.resource(publicId, { type: TYPE, resource_type: "image" });
    return {
      version: String(image.version),
      format: image.format,
      width: image.width,
      height: image.height,
      bytes: image.bytes,
    };
  } catch (cause) {
    // The SDK rejects with a plain object rather than an Error.
    const code = (cause as { error?: { http_code?: number } })?.error?.http_code;
    if (code === 404) return null;
    throw new Error(`Cloudinary could not read the image (status ${code ?? "unknown"}).`);
  }
}

/** Stores an image this server made. */
export function saveImage(publicId: string, data: Buffer): Promise<StoredImage> {
  return new Promise((resolve, reject) => {
    client()
      .uploader.upload_stream(
        { public_id: publicId, type: TYPE, resource_type: "image", overwrite: false, timeout: 60_000 },
        (error, image) => {
          if (!image) return reject(new Error(`Cloudinary could not save the image (status ${error?.http_code}).`));
          const { version, format, width, height, bytes } = image;
          resolve({ version: String(version), format, width, height, bytes });
        },
      )
      .end(data);
  });
}

async function fetchPng(image: { publicId: string; version: string }, transformation: object): Promise<Buffer> {
  const url = client().url(image.publicId, {
    type: TYPE,
    sign_url: true,
    version: image.version,
    format: "png",
    transformation: [transformation],
  });
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`Cloudinary could not send the image (status ${response.status}).`);
  return Buffer.from(await response.arrayBuffer());
}

/** The picture as PNG, at most 2048 px wide or high: enough detail for a model, and a bounded size. */
export function loadImage(image: { publicId: string; version: string }): Promise<Buffer> {
  return fetchPng(image, { width: 2048, height: 2048, crop: "limit" });
}

/** The whole picture centred on a canvas of exactly this size. The space around it is transparent. */
export function loadPaddedImage(
  image: { publicId: string; version: string },
  size: { width: number; height: number },
): Promise<Buffer> {
  return fetchPng(image, { ...size, crop: "pad", background: "transparent" });
}

/**
 * Best effort. The caller's own work is already decided when this runs, so a failure
 * leaves an unused file behind and is logged instead of failing the request. False means that.
 */
export async function deleteImage(publicId: string): Promise<boolean> {
  try {
    await client().uploader.destroy(publicId, { type: TYPE, invalidate: true });
    return true;
  } catch {
    console.error("storage.delete_failed", { publicId });
    return false;
  }
}

/** Exactly this size, as PNG. When the shape differs, Cloudinary crops around the subject. */
export function croppedUrl(
  image: { publicId: string; version: string },
  size: { width: number; height: number },
): string {
  return client().url(image.publicId, {
    type: TYPE,
    sign_url: true,
    version: image.version,
    format: "png",
    transformation: [{ width: size.width, height: size.height, crop: "fill", gravity: "auto" }],
  });
}

export function imageUrl(image: { publicId: string; version: string }, width: number): string {
  return client().url(image.publicId, {
    type: TYPE,
    sign_url: true,
    version: image.version,
    transformation: [{ width, crop: "limit", fetch_format: "auto", quality: "auto" }],
  });
}
