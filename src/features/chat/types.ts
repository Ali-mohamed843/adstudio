import type { AdFormatId } from "@/config/ads";
import type { TimelineItem } from "@/server/chat/timeline";
import type { KeptPhoto } from "@/server/generation/versions";

/** A finished photo as the chat shows it, whether it comes from the conversation or the kept photos. */
export type ChatPhoto = Pick<KeptPhoto, "id" | "userId" | "prompt" | "format" | "createdAt" | "sourceId" | "small" | "large">;

/** Every finished photo on the screen by id. The conversation can reach further back than the newest kept ones. */
export function photosById(items: TimelineItem[], kept: ChatPhoto[]): Map<string, ChatPhoto> {
  const photos = new Map<string, ChatPhoto>();
  for (const item of items) {
    if (item.type !== "shoot") continue;
    for (const { id, url } of item.shots) {
      if (!url) continue;
      const { userId, text: prompt, createdAt, source } = item;
      const format: AdFormatId = item.format;
      photos.set(id, { id, userId, prompt, format, createdAt, sourceId: source?.id ?? null, small: url, large: url });
    }
  }
  for (const photo of kept) photos.set(photo.id, photo);
  return photos;
}
