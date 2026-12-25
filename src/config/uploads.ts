/** Product photo limits, used by the upload form and checked again on the server. */
export const PHOTO_LIMITS = {
  maxBytes: 10 * 1024 * 1024,
  minSide: 300,
  maxSide: 12_000,
  perProject: 10,
  /** Browser file type to the format name Cloudinary reports. */
  types: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" },
} as const;

export const PHOTO_ACCEPT = Object.keys(PHOTO_LIMITS.types).join(",");
export const PHOTO_FORMATS: readonly string[] = Object.values(PHOTO_LIMITS.types);

export const PHOTO_MESSAGES = {
  type: "Choose a JPG, PNG or WebP image.",
  size: "Choose an image of 10 MB or less.",
  dimensions: `Choose an image between ${PHOTO_LIMITS.minSide} and ${PHOTO_LIMITS.maxSide} pixels on each side.`,
  limit: `A project holds up to ${PHOTO_LIMITS.perProject} photos. Remove one to add another.`,
} as const;
