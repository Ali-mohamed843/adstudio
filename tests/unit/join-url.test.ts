import { afterEach, expect, it, vi } from "vitest";

const request = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => request.headers }));
const { joinUrl } = await import("@/server/auth/join-url");
afterEach(() => vi.unstubAllEnvs());

it("sends invited people to the configured address, whatever the request claims", async () => {
  vi.stubEnv("APP_URL", "https://studio.example.com");
  request.headers = new Headers({ origin: "https://evil.example" });
  expect(await joinUrl()).toBe("https://studio.example.com/join");
});

it("uses the address of the page when none is configured", async () => {
  vi.stubEnv("APP_URL", "");
  request.headers = new Headers({ origin: "http://localhost:3000" });
  expect(await joinUrl()).toBe("http://localhost:3000/join");
});

it("refuses an address that isn't a web address", async () => {
  vi.stubEnv("APP_URL", "javascript:alert(1)");
  await expect(joinUrl()).rejects.toThrow("APP_URL");
});
