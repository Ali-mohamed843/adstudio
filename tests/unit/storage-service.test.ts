import { afterAll, expect, it, vi } from "vitest";
import { field, startService, type Answer } from "../helpers/local-service";

/** The real Cloudinary SDK, talking to a local server. */
const stored: Answer = { status: 200, json: { version: 3, format: "png", width: 1024, height: 1280, bytes: 9 } };
const failed = (status: number): Answer => ({ status, json: { error: { message: "no" } } });

const cloudinary = await startService(() => stored);
vi.stubEnv("CLOUDINARY_URL", `cloudinary://key:secret@demo?upload_prefix=${cloudinary.url}`);
vi.stubEnv("CLOUDINARY_CLOUD_NAME", "demo");
vi.stubEnv("CLOUDINARY_API_KEY", "key");
vi.stubEnv("CLOUDINARY_API_SECRET", "secret");
const { readImage, saveImage } = await import("@/server/storage/images");
afterAll(() => cloudinary.stop());

const save = () => saveImage("ads/1", Buffer.from("paid picture"));

it.each([500, 503, 429])("keeps a paid image when Cloudinary fails once with %i", async (status) => {
  cloudinary.use((_, count) => (count === 1 ? failed(status) : stored));
  expect(await save()).toEqual({ version: "3", format: "png", width: 1024, height: 1280, bytes: 9 });
  expect(cloudinary.calls).toHaveLength(2);
  // The second try sends the whole picture again, to the same address.
  for (const { body } of cloudinary.calls) {
    expect(body).toContain("paid picture");
    expect(field(body, "public_id")).toBe("ads/1");
  }
});

it("gives up when Cloudinary stays down", async () => {
  cloudinary.use(() => failed(500));
  await expect(save()).rejects.toThrow("Cloudinary could not save the image (status 500).");
  expect(cloudinary.calls).toHaveLength(3);
});

it("doesn't repeat an upload that Cloudinary will never accept", async () => {
  cloudinary.use(() => failed(400));
  await expect(save()).rejects.toThrow("status 400");
  expect(cloudinary.calls).toHaveLength(1);
});

it("tells a missing file from a service that is down", async () => {
  cloudinary.use(() => failed(404));
  expect(await readImage("photos/none")).toBeNull();
  cloudinary.use(() => failed(500));
  await expect(readImage("photos/none")).rejects.toThrow("status 500");
});
