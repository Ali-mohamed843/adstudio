import "server-only";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { env } from "@/server/config/env";

/**
 * The only place that talks to Cloudinary. Every image is stored as `authenticated`: its
 * URL works only with a signature made here, because product photos are often unreleased.
 */
const TYPE = "authenticated";

/** Together about a minute, the time that jobs.ts leaves for saving. */
const SAVE_ATTEMPTS = 3;
const SAVE_TIMEOUT_MS = 20_000;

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

const toStored = ({ version, format, width, height, bytes }: UploadApiResponse): StoredImage => ({
  version: String(version),
  format,
  width,
  height,
  bytes,
});

/**
 * What Cloudinary actually holds, or null when nothing was uploaded to this address. This is
 * `explicit` without any change, from the Upload API. The Admin API can read a file too, but
 * its few hundred calls an hour are shared by everyone who uses this app.
 */
export async function readImage(publicId: string): Promise<StoredImage | null> {
  try {
    return toStored(await client().uploader.explicit(publicId, { type: TYPE, resource_type: "image" }));
  } catch (cause) {
    // The SDK rejects with a plain object rather than an Error, nested when the network failed.
    const { error, ...rest } = cause as { error?: { http_code?: number }; http_code?: number };
    const code = error?.http_code ?? rest.http_code;
    if (code === 404) return null;
    throw new Error(`Cloudinary could not read the image (status ${code ?? "unknown"}).`);
  }
}

class SaveError extends Error {
  constructor(readonly status: number | undefined) {
    super(`Cloudinary could not save the image (status ${status ?? "unknown"}).`);
  }
  /** Too many requests, a failure on their side or a lost connection. 499 is the SDK's timeout. */
  get mayPass() {
    const { status } = this;
    return status === undefined || status === 420 || status === 429 || status === 499 || status >= 500;
  }
}

function saveOnce(publicId: string, data: Buffer): Promise<StoredImage> {
  return new Promise((resolve, reject) => {
    client()
      .uploader.upload_stream(
        { public_id: publicId, type: TYPE, resource_type: "image", overwrite: false, timeout: SAVE_TIMEOUT_MS },
        (error, image) => (image ? resolve(toStored(image)) : reject(new SaveError(error?.http_code))),
      )
      .end(data);
  });
}

/**
 * Stores an image this server made. By now it has been paid for, so a short failure of the
 * storage must not lose it. Saving twice is harmless: the second one finds the first file.
 */
export async function saveImage(publicId: string, data: Buffer): Promise<StoredImage> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await saveOnce(publicId, data);
    } catch (cause) {
      if (attempt === SAVE_ATTEMPTS || !(cause instanceof SaveError && cause.mayPass)) throw cause;
      await new Promise((resolve) => setTimeout(resolve, attempt * 500));
    }
  }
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
