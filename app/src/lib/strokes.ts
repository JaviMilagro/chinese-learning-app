// Stroke data for one character, as Hanzi Writer reads it.
export interface StrokeData {
  strokes: string[];
  medians: number[][][];
}

// Hanzi Writer's charDataLoader. Only the handwriting characters have strokes
// (data/content/characters/): they are one file of the build, stored with the
// app, so any other character is an error.
export async function load(char: string): Promise<StrokeData> {
  const { default: strokes } = await import("virtual:strokes");
  const data = Object.hasOwn(strokes, char) ? strokes[char] : undefined;
  if (!data) throw new Error(`no stroke data for ${char}`);
  return data;
}
