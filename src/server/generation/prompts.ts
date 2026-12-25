import type { Light } from "@/config/lamp";

/** Builds the instructions for the image model. Pure, so the wording can be tested. */
const KEEP_PRODUCT =
  "Keep the product exactly as it is in the reference photo: the same shape, proportions, materials, colours, logo and label text. Do not redesign it, and do not add or remove parts.";
const NO_TEXT = "Do not add any text, logo, watermark, border or price anywhere else in the picture.";

export function editPrompt(instruction: string, hasProductPhoto: boolean): string {
  return [
    "Edit the first image, which is an advertising photograph. Change only what the instruction asks for and keep everything else the same.",
    `Instruction: ${instruction}`,
    hasProductPhoto && "The second image is the original product photo. Use it only as the reference for how the product looks.",
    KEEP_PRODUCT,
    NO_TEXT,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function extendPrompt(): string {
  return [
    "This advertising photograph sits on a larger canvas. The empty, transparent areas around it are not part of the photograph.",
    "Fill those areas by continuing the same scene: the same surfaces, background, light, shadows and perspective, so the result is one seamless photograph that reaches every edge. Leave no blank areas, borders, frames or visible seams.",
    "Keep the existing photograph as it is, at the same size and place. Do not repeat the product.",
    NO_TEXT,
  ].join("\n\n");
}

const LIGHT_COLORS = [
  "soft golden yellow, like early morning sun",
  "neutral warm white, like daylight",
  "deep orange, like the sun just before it sets",
  "saturated pink, like a stage light",
  "vivid yellow-green lime, like a neon light",
]; // In the order of LAMP_COLORS.

/** Where the lamp was held, in the words of a photographer. Left and right are those of the picture. */
export function lightPrompt({ x, y, color, power }: Light): string {
  const side = x < 0 ? "left" : "right";
  const other = x < 0 ? "right" : "left";
  const isFront = Math.abs(x) <= 0.25;
  const from = isFront
    ? "directly in front of the product, beside the camera"
    : `${Math.abs(x) > 0.7 ? "far" : "a little"} to the ${side} of the product, as seen in the picture`;
  const height =
    y > 0.85
      ? "high above it, shining steeply down, so shadows are short"
      : y < 0.42
        ? "low, near the ground, so shadows are long and stretch far across the surface"
        : "at the height of its middle, so shadows have a medium length";
  return [
    `Light: one single key light decides how this photograph is lit. It is ${from}, and ${height}.`,
    `Its colour is ${LIGHT_COLORS[color]}. It is ${power > 0.8 ? "strong and direct" : power > 0.55 ? "of medium strength" : "dim, in a dark and moody scene"}.`,
    isFront
      ? "The front of the product is evenly lit, and its shadow falls behind it."
      : `The ${side} side of the product is brightly lit, its ${other} side falls into shadow, and the shadow it casts lies to the ${other}.`,
    "If the scene suggests another light, follow this one. Do not show the lamp itself.",
  ].join(" ");
}

export function scenePrompt(scene: string, light: Light | null = null): string {
  return [
    "Create a photorealistic advertising photograph of the product in the reference photo.",
    `Scene: ${scene}`,
    light && lightPrompt(light),
    KEEP_PRODUCT,
    light && "The reference photo's own light does not count. Relight the product completely.",
    "Match the light, shadows, reflections and perspective of the product to the scene. Show the whole product, with calm space around it.",
    NO_TEXT,
  ]
    .filter(Boolean)
    .join("\n\n");
}
