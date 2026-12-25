import { zipSync } from "fflate";
import type { FileType } from "./draw-ad";

/** Keeps letters of every script, so an Arabic project name still gives a readable file name. */
export function fileName(projectName: string, suffix: string, type: FileType | "zip"): string {
  const base = projectName.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "ad";
  return `${base}-${suffix}.${type}`;
}

export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers read the file a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function toZip(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const entries = await Promise.all(
    files.map(async ({ name, blob }) => [name, new Uint8Array(await blob.arrayBuffer())] as const),
  );
  // PNG and JPG are already compressed, so level 0 only saves time.
  return new Blob([new Uint8Array(zipSync(Object.fromEntries(entries), { level: 0 }))], { type: "application/zip" });
}
