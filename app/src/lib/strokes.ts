// Stroke data for one character, as Hanzi Writer reads it.
export interface StrokeData {
  strokes: string[];
  medians: number[][][];
}

const cache = new Map<string, Promise<StrokeData>>();

async function fetchStrokes(char: string): Promise<StrokeData> {
  const response = await fetch(`/strokes/${encodeURIComponent(char)}.json`);
  if (!response.ok) throw new Error(`no stroke data for ${char}`);
  return (await response.json()) as StrokeData;
}

// Hanzi Writer's charDataLoader. A failed load is not kept, so it can be retried.
export function load(char: string): Promise<StrokeData> {
  let data = cache.get(char);
  if (!data) {
    data = fetchStrokes(char).catch((error: unknown) => {
      cache.delete(char);
      throw error;
    });
    cache.set(char, data);
  }
  return data;
}
