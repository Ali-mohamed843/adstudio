import { z } from "zod";
import { AD_FORMATS, MAX_VARIATIONS, SCENE_MAX, type AdFormatId } from "@/config/ads";
import { lightSchema } from "@/config/lamp";

const formatSchema = z.enum(Object.keys(AD_FORMATS) as [AdFormatId, ...AdFormatId[]]);

export const generateSchema = z.object({
  requestId: z.uuid(),
  projectId: z.uuid(),
  photoId: z.uuid("Choose a product photo."),
  scene: z
    .string()
    .trim()
    .min(3, "Describe the scene in a few words.")
    .max(SCENE_MAX, `Keep the description under ${SCENE_MAX} characters.`),
  /** The lamp someone held for this photo. */
  light: lightSchema.nullish(),
  format: formatSchema,
  count: z.number().int().min(1).max(MAX_VARIATIONS),
});

export const editSchema = z.object({
  requestId: z.uuid(),
  versionId: z.uuid(),
  instruction: z
    .string()
    .trim()
    .min(3, "Say what to change in a few words.")
    .max(SCENE_MAX, `Keep the message under ${SCENE_MAX} characters.`),
});

export const extendSchema = z.object({ requestId: z.uuid(), versionId: z.uuid(), format: formatSchema });
