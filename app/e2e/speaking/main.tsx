// One part of HSK Speaking by itself, ?part=2 or 3, or else part 1, for the browser test: the app's sentences,
// the browser's microphone, and a stand-in for the transcription.

import { createRoot } from "react-dom/client";
import { Part1 } from "../../src/features/speaking/Part1";
import { Part2 } from "../../src/features/speaking/Part2";
import { Part3 } from "../../src/features/speaking/Part3";
import type { Send } from "../../src/features/speaking/useRecording";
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

const send: Send = (audio) => {
  sent.push({ size: audio.size, type: audio.type });
  // The first one fails, as on a lost connection.
  return sent.length === 1
    ? Promise.reject(new Error("offline"))
    : Promise.resolve({ text: "你好", uncertain: [] });
};

// The set's pictures are not drawn yet: two of Writing's stand in.
const pictures = [1, 2].map((n) => ({
  id: `hsk3-1/S2/${String(n)}`,
  image: `writing/task-0${String(n)}.webp`,
  alt: `A stand-in picture, number ${String(n)}.`,
}));
const questions = [
  {
    id: "hsk3-1/S3/1",
    hanzi: "你最喜欢哪个季节？为什么？请说一说你在这个季节常做什么。",
  },
  {
    id: "hsk3-1/S3/2",
    hanzi: "周末你喜欢在家休息，还是和朋友出去运动？为什么？",
  },
];

const rest = {
  level: 3,
  send,
  onDone: () => undefined,
  onBack: () => undefined,
};
const part = new URLSearchParams(location.search).get("part");

createRoot(document.getElementById("root") as HTMLElement).render(
  part === "2" ? (
    <Part2 items={pictures} {...rest} />
  ) : part === "3" ? (
    <Part3 items={questions} {...rest} />
  ) : (
    <Part1 items={items} {...rest} />
  ),
);
