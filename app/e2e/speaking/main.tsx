// Part 1 of HSK Speaking by itself, for the browser test: the app's sentences,
// the browser's microphone, and a stand-in for the transcription.

import { createRoot } from "react-dom/client";
import { Part1 } from "../../src/features/speaking/Part1";
import { writeTheme } from "../../src/lib/theme";
import "../../src/ui/base";

const items = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
  id: `hsk3-1/S1/${String(n)}`,
  audio: `rep${String(n)}.mp4`,
}));

writeTheme(document.documentElement);

// What was recorded, for the test to read.
export interface Sent {
  size: number;
  type: string;
}
const sent: Sent[] = [];
Object.assign(window, { sent });

createRoot(document.getElementById("root") as HTMLElement).render(
  <Part1
    level={3}
    items={items}
    send={(audio) => {
      sent.push({ size: audio.size, type: audio.type });
      // The first one fails, as on a lost connection.
      return sent.length === 1
        ? Promise.reject(new Error("offline"))
        : Promise.resolve({ text: "你好", uncertain: [] });
    }}
    onDone={() => undefined}
    onBack={() => undefined}
  />,
);
