// A level's questions are read when they are asked for, not with the hub.

import { expect, test, vi } from "vitest";
import { quizOfLevel } from "./quizFile";

const read = vi.fn();
vi.mock("../../../../data/content/quiz/hsk1.json", () => {
  read();
  return { default: { stimuli: [], items: [] } };
});

test("a level's file is read only when it is asked for", async () => {
  expect(read).not.toHaveBeenCalled();
  await quizOfLevel(1);
  expect(read).toHaveBeenCalledOnce();
});
