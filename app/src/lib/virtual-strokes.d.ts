// Made by the build (vite.config.ts): the strokes of the handwriting characters.
declare module "virtual:strokes" {
  const strokes: Record<string, import("./strokes").StrokeData>;
  export default strokes;
}
