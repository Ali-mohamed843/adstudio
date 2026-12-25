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

export function scenePrompt(scene: string): string {
  return [
    "Create a photorealistic advertising photograph of the product in the reference photo.",
    `Scene: ${scene}`,
    KEEP_PRODUCT,
    "Match the light, shadows, reflections and perspective of the product to the scene. Show the whole product, with calm space around it.",
    NO_TEXT,
  ].join("\n\n");
}
