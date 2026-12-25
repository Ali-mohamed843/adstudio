import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FIRST_LIGHT, type Light } from "@/config/lamp";
import { createSender } from "@/features/lamp/sender";

vi.mock("@/server/photos/photos", () => ({ listPhotos: vi.fn() }));
vi.mock("@/server/projects/projects", () => ({ getProject: vi.fn() }));

const { beginShot, clearShot, finishShot, getLampSubject, openLamp, pressShutter, shineLamp, watchLamp } = await import("@/server/lamp/lamp");

const mona = { workspaceId: "org_1", userId: "user_mona", isAdmin: false };
const omar = { ...mona, userId: "user_omar" };
const subject = { name: "Beach", picture: "https://example.com/a.png" };
const HOUR = 60 * 60_000;

async function read(reader: ReadableStreamDefaultReader<Uint8Array>) {
  const { value } = await reader.read();
  return JSON.parse(new TextDecoder().decode(value).replace(/^data: /, ""));
}

describe("a lamp", () => {
  it("passes the phone's light on to its own screen only", async () => {
    const code = openLamp(mona, "chat_1", subject);
    const other = openLamp(omar, "chat_1", subject);
    expect(other).not.toBe(code);

    const screen = watchLamp(code, null).getReader();
    const otherScreen = watchLamp(other, null).getReader();
    expect(await read(screen)).toEqual({ type: "ready", square: null, shot: null });
    await read(otherScreen);

    expect(shineLamp(code, FIRST_LIGHT)).toEqual({ shot: null });
    expect(await read(screen)).toEqual({ type: "light", light: FIRST_LIGHT });
    const nothing = Promise.race([read(otherScreen), new Promise((resolve) => setTimeout(resolve, 20, "nothing"))]);
    expect(await nothing).toBe("nothing");
    await screen.cancel();
  });

  it("stays the same lamp when the screen is reloaded", () => {
    expect(openLamp(mona, "chat_2", subject)).toBe(openLamp(mona, "chat_2", subject));
  });

  it("goes on working after a screen is closed", async () => {
    const code = openLamp(mona, "chat_3", subject);
    await watchLamp(code, null).cancel();
    expect(shineLamp(code, FIRST_LIGHT)).toEqual({ shot: null });
  });

  it("answers a wrong code and an old one in the same way", () => {
    const old = openLamp(mona, "chat_4", subject, Date.now() - 3 * HOUR);
    for (const code of [old, "wrong"]) {
      expect(getLampSubject(code)).toBeNull();
      expect(shineLamp(code, FIRST_LIGHT)).toBeNull();
    }
  });
});

describe("shooting with a lamp", () => {
  const press = (id: string) => ({ id, scene: "On wet sand", light: FIRST_LIGHT });

  it("makes one photo from two presses at the same moment", () => {
    openLamp(mona, "shoot_1", subject);
    expect(beginShot(mona, "shoot_1", press("a"))).toBe("begun");
    expect(beginShot(mona, "shoot_1", press("b"))).toBe("busy");
  });

  it("makes one photo when two open screens hear the same press", () => {
    openLamp(mona, "shoot_2", subject);
    expect(beginShot(mona, "shoot_2", press("a"))).toBe("begun");
    expect(beginShot(mona, "shoot_2", press("a"))).toBe("repeat");
  });

  it("shows the finished photo on the phone until someone moves the light again", () => {
    const code = openLamp(mona, "shoot_3", subject);
    beginShot(mona, "shoot_3", press("a"));
    clearShot({ code }); // Nothing to clear while it is being made.
    expect(shineLamp(code, FIRST_LIGHT)?.shot?.status).toBe("shooting");
    finishShot(mona, "shoot_3", "a", { status: "ready", url: "https://example.com/ad.png" });
    expect(shineLamp(code, FIRST_LIGHT)?.shot).toEqual({ ...press("a"), status: "ready", url: "https://example.com/ad.png" });
    clearShot({ code });
    expect(shineLamp(code, FIRST_LIGHT)).toEqual({ shot: null });
    expect(beginShot(mona, "shoot_3", press("b"))).toBe("begun");
  });

  it("can shoot again after a photo that never started", () => {
    openLamp(mona, "shoot_4", subject);
    beginShot(mona, "shoot_4", press("a"));
    finishShot(mona, "shoot_4", "a", null);
    expect(beginShot(mona, "shoot_4", press("a"))).toBe("begun");
  });

  it("does nothing with a press when no big screen is open", async () => {
    const code = openLamp(mona, "shoot_5", subject);
    expect(pressShutter(code, press("a"))).toBe("nobody");
    const screen = watchLamp(code, null).getReader();
    await read(screen);
    expect(pressShutter(code, { id: "a", light: FIRST_LIGHT })).toBe("heard");
    expect(await read(screen)).toEqual({ type: "press", id: "a", light: FIRST_LIGHT });
    expect(pressShutter("wrong", { id: "a", light: FIRST_LIGHT })).toBe("ended");
    await screen.cancel();
  });

  it("never touches the lamp of someone else in the same chat", () => {
    openLamp(mona, "shoot_6", subject);
    const other = openLamp(omar, "shoot_6", subject);
    beginShot(mona, "shoot_6", press("a"));
    expect(shineLamp(other, FIRST_LIGHT)).toEqual({ shot: null });
    expect(beginShot(omar, "shoot_6", press("b"))).toBe("begun");
  });
});

describe("sending from the phone", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("skips to the newest light when the network is slow", async () => {
    const sent: number[] = [];
    const send = createSender(async (light: Light) => {
      sent.push(light.x);
      await new Promise((resolve) => setTimeout(resolve, 200));
    });
    for (let step = 0; step <= 10; step++) void send({ ...FIRST_LIGHT, x: step / 10 });
    await vi.runAllTimersAsync();
    expect(sent).toEqual([0, 1]);
  });
});
