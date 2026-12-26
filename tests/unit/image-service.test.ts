import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";
import { startService, type Answer } from "../helpers/local-service";

/** The real OpenAI SDK, talking to a local server that answers the way OpenAI does. */
const picture = Buffer.from("a finished picture");
const ready: Answer = { status: 200, json: { created: 1, data: [{ b64_json: picture.toString("base64") }] } };
const refuse = (status: number, code: string, headers = {}): Answer => ({
  status,
  headers: { "retry-after": "0", ...headers },
  json: { error: { message: "a detail with the user's text", type: "error", code } },
});

const openai = await startService(() => ready);
vi.stubEnv("OPENAI_BASE_URL", `${openai.url}/v1`);
vi.stubEnv("OPENAI_API_KEY", "test-key");
vi.stubEnv("IMAGE_PROVIDER", "openai");
const { getImageProvider } = await import("@/server/generation/image-provider");

const ask = () =>
  getImageProvider()({ model: "draft", prompt: "On wet sand", images: [Buffer.from("png")], width: 1024, height: 1024 });

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => openai.stop());

it("returns the picture and pays for one request", async () => {
  openai.use(() => ready);
  expect(await ask()).toEqual(picture);
  expect(openai.calls).toHaveLength(1);
  expect(openai.calls[0].path).toBe("/v1/images/edits");
});

it("waits and asks again when the service is busy", async () => {
  openai.use((_, count) => (count < 3 ? refuse(429, "rate_limit_exceeded") : ready));
  expect(await ask()).toEqual(picture);
  expect(openai.calls).toHaveLength(3);
});

it("gives up on a service that stays busy, with a message for people", async () => {
  openai.use(() => refuse(429, "rate_limit_exceeded"));
  await expect(ask()).rejects.toThrow("The image service is busy. Try again in a minute.");
  expect(openai.calls.length).toBeGreaterThan(1);
  expect(openai.calls.length).toBeLessThanOrEqual(4);
});

it("doesn't keep asking when the account has no money left", async () => {
  openai.use(() => refuse(429, "insufficient_quota"));
  await expect(ask()).rejects.toThrow("The image service had a problem.");
  expect(openai.calls).toHaveLength(1);
});

it.each([
  [500, "server_error", "The image service had a problem."],
  [400, "moderation_blocked", "The image service declined this description. Reword it and try again."],
])("never repeats a request that may have been paid or was declined (%i)", async (status, code, message) => {
  openai.use(() => refuse(status, code));
  await expect(ask()).rejects.toThrow(message);
  expect(openai.calls).toHaveLength(1);
});
