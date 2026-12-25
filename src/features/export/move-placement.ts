import type { AdFormatId } from "@/config/ads";
import type { Headline, Placement } from "@/config/headline";

type Placements = Headline["placement"];

const isSame = (a: Placement, b: Placement) => a.x === b.x && a.y === b.y && a.size === b.size;

/**
 * Moves the headline in one format. Moving it in the format the ad was shot in also moves
 * it in the formats that still have the same place, so a person places it once.
 */
export function movePlacement(
  now: Placements,
  format: AdFormatId,
  shotIn: AdFormatId,
  part: Partial<Placement>,
): Placements {
  const before = now[format];
  const moved = { ...before, ...part };
  const next = (of: AdFormatId) =>
    of === format || (format === shotIn && isSame(now[of], before)) ? moved : now[of];
  return { SQUARE: next("SQUARE"), PORTRAIT: next("PORTRAIT"), LANDSCAPE: next("LANDSCAPE") };
}
