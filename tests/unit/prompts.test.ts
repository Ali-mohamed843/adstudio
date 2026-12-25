import { describe, expect, it } from "vitest";
import { FIRST_LIGHT } from "@/config/lamp";
import { lightPrompt, scenePrompt } from "@/server/generation/prompts";

describe("the light in the instructions", () => {
  it("puts the shadow on the side away from the lamp", () => {
    const left = lightPrompt({ ...FIRST_LIGHT, x: -0.9, y: 0.2 });
    expect(left).toContain("far to the left of the product");
    expect(left).toContain("The left side of the product is brightly lit, its right side falls into shadow");
    expect(left).toContain("shadows are long");
    const right = lightPrompt({ ...FIRST_LIGHT, x: 0.5, y: 1.1 });
    expect(right).toContain("a little to the right of the product");
    expect(right).toContain("shadow it casts lies to the left");
    expect(right).toContain("shadows are short");
  });

  it("names no side for a lamp in front", () => {
    expect(lightPrompt({ ...FIRST_LIGHT, x: 0.1 })).not.toMatch(/(left|right) (side )?of the product/);
  });

  it("leaves photos without a lamp as they were", () => {
    expect(scenePrompt("On wet sand")).not.toContain("key light");
    expect(scenePrompt("On wet sand", FIRST_LIGHT)).toContain("Scene: On wet sand");
  });
});
