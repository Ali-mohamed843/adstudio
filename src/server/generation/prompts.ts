/** Builds the instructions for the image model. Pure, so the wording can be tested. */
const KEEP_PRODUCT =
  "Keep the product exactly as it is in the reference photo: the same shape, proportions, materials, colours, logo and label text. Do not redesign it, and do not add or remove parts.";
const NO_TEXT = "Do not add any text, logo, watermark, border or price anywhere else in the picture.";

export function scenePrompt(scene: string): string {
  return [
    "Create a photorealistic advertising photograph of the product in the reference photo.",
    `Scene: ${scene}`,
    KEEP_PRODUCT,
    "Match the light, shadows, reflections and perspective of the product to the scene. Show the whole product, with calm space around it.",
    NO_TEXT,
  ].join("\n\n");
}
