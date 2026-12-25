/** Ad formats and request limits, shared by the forms and the server. */
export const AD_FORMATS = {
  SQUARE: { label: "Square", ratio: "1:1", width: 1024, height: 1024 },
  PORTRAIT: { label: "Portrait", ratio: "4:5", width: 1024, height: 1280 },
  LANDSCAPE: { label: "Landscape", ratio: "16:9", width: 1536, height: 864 },
} as const;

export type AdFormatId = keyof typeof AD_FORMATS;

export const SCENE_MAX = 1000;
export const MAX_VARIATIONS = 4;
