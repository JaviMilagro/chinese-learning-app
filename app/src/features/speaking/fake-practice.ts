// A made-up set and the steps through it. Used by tests only.

import type { SpeakingSet } from "../../lib/content-types";
import { tap, type fakeMedia } from "../../lib/test-media";
import { wait } from "./fake-microphone";

export const SET: SpeakingSet = {
  setId: "set",
  level: 3,
  repeat: [
    {
      id: "set/S1/1",
      hanzi: "你好。",
      pinyin: "Nǐ hǎo.",
      grammarIds: ["G3-001"],
      audio: "rep1.mp4",
    },
  ],
  pictures: [{ id: "set/S2/1", image: "speaking/1.webp", alt: "A picture." }],
  questions: [{ id: "set/S3/1", hanzi: "你喜欢什么？" }],
};

export const press = async (name: string) => {
  await tap(name);
  await wait(0.05);
};

// The sentence of part 1, heard and said.
export const say = async (media: ReturnType<typeof fakeMedia>) => {
  await press("Play sentence");
  media.end();
  await wait(1);
  await press("Done");
};
