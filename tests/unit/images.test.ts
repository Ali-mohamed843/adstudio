import { createHash } from "node:crypto";
import { expect, it, vi } from "vitest";
import { imageUrl, signUpload } from "@/server/storage/images";

vi.stubEnv("CLOUDINARY_CLOUD_NAME", "demo");
vi.stubEnv("CLOUDINARY_API_KEY", "key");
vi.stubEnv("CLOUDINARY_API_SECRET", "top-secret");

it("signs every upload rule, so the browser cannot loosen one", () => {
  const { fields } = signUpload("adstudio/org/project/photos/1", ["jpg", "png"]);
  const { api_key, signature, ...rules } = fields;
  const text = Object.keys(rules)
    .sort()
    .map((name) => `${name}=${rules[name]}`)
    .join("&");

  expect(api_key).toBe("key");
  expect(rules).toMatchObject({ type: "authenticated", overwrite: "false", allowed_formats: "jpg,png" });
  expect(["sha1", "sha256"].map((name) => createHash(name).update(`${text}top-secret`).digest("hex"))).toContain(
    signature,
  );
  expect(JSON.stringify(fields)).not.toContain("top-secret");
});

it("serves images from signed private addresses", () => {
  expect(imageUrl({ publicId: "a/b", version: "12" }, 800)).toMatch(
    /^https:\/\/res\.cloudinary\.com\/demo\/image\/authenticated\/s--[\w-]+--\/.*w_800.*\/v12\/a\/b/,
  );
});
