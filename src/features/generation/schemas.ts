import { z } from "zod";
import { AD_FORMATS, MAX_VARIATIONS, SCENE_MAX, type AdFormatId } from "@/config/ads";

export const generateSchema = z.object({
  requestId: z.uuid(),
  projectId: z.uuid(),
  photoId: z.uuid("Choose a product photo."),
  scene: z
    .string()
    .trim()
    .min(3, "Describe the scene in a few words.")
    .max(SCENE_MAX, `Keep the description under ${SCENE_MAX} characters.`),
  format: z.enum(Object.keys(AD_FORMATS) as [AdFormatId, ...AdFormatId[]]),
  count: z.number().int().min(1).max(MAX_VARIATIONS),
});
