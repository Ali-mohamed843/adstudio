import { describe, expect, it } from "vitest";
import { FIRST_LIGHT, LAMP_REACH, lightSchema } from "@/config/lamp";
import { easeLight, placeLight } from "@/features/lamp/light";
import { movedSince } from "@/features/lamp/motion";
import { lightName } from "@/lib/light-name";

describe("where the lamp is", () => {
  it("never leaves its reach, so the server never refuses it", () => {
    for (const [x, y] of [[9, 9], [-9, -9]]) {
      const light = placeLight(FIRST_LIGHT, x, y);
      expect(lightSchema.safeParse(light).success).toBe(true);
      expect(Math.abs(light.x)).toBe(LAMP_REACH.x);
    }
  });

  it("says in words what the light does", () => {
    expect(lightName(FIRST_LIGHT)).toBe("Sunset light, low from the left");
    expect(lightName({ x: 0, y: 1.1, color: 1, power: 1 })).toBe("Daylight, high from the front");
    expect(lightName({ x: 0.6, y: 0.6, color: 3, power: 1 })).toBe("Pink light, from the right");
  });

  it("arrives at the new light instead of coming closer forever", () => {
    const target = placeLight(FIRST_LIGHT, 1, 1);
    let light = FIRST_LIGHT;
    for (let frame = 0; frame < 60; frame++) light = easeLight(light, target, 0.2);
    expect(light).toBe(target);
  });
});

describe("a phone in the hand", () => {
  const upright = { alpha: 0, beta: 90, gamma: 0 };
  const reading = { alpha: 120, beta: 50, gamma: 0 };

  it("leaves the lamp alone when it doesn't move", () => {
    const still = movedSince(reading, reading);
    expect(still.x).toBeCloseTo(0);
    expect(still.y).toBeCloseTo(0);
  });

  it("moves the lamp to the side it is turned to", () => {
    // Seen from above, a growing alpha turns to the left.
    expect(movedSince(upright, { ...upright, alpha: 30 }).x).toBeCloseTo(-30 / 45);
    expect(movedSince(upright, { ...upright, alpha: 330 }).x).toBeCloseTo(30 / 45);
  });

  it("moves the lamp up when the phone is raised", () => {
    const { x, y } = movedSince(reading, { ...reading, beta: 80 });
    expect(y).toBeCloseTo(30 / 45);
    expect(x).toBeCloseTo(0);
  });

  it("doesn't jump where the reported angles do", () => {
    // Almost the same pose on both sides of upright: the browser flips two angles by 180°.
    const before = { alpha: 0, beta: 89.5, gamma: 0 };
    const after = { alpha: 180, beta: 89.5, gamma: 180 };
    const { x, y } = movedSince(before, after);
    expect(Math.hypot(x, y)).toBeLessThan(0.05);
  });
});
