import { expect, it } from "vitest";
import { EMPTY_HEADLINE } from "@/config/headline";
import { movePlacement } from "@/features/export/move-placement";

it("moves the other sizes along until they get a place of their own", () => {
  const start = EMPTY_HEADLINE.placement;
  const together = movePlacement(start, "SQUARE", "SQUARE", { y: 80 });
  expect([together.SQUARE.y, together.PORTRAIT.y, together.LANDSCAPE.y]).toEqual([80, 80, 80]);

  const apart = movePlacement(together, "PORTRAIT", "SQUARE", { y: 20 });
  expect([apart.SQUARE.y, apart.PORTRAIT.y, apart.LANDSCAPE.y]).toEqual([80, 20, 80]);

  const later = movePlacement(apart, "SQUARE", "SQUARE", { y: 60 });
  expect([later.SQUARE.y, later.PORTRAIT.y, later.LANDSCAPE.y]).toEqual([60, 20, 60]);
});
