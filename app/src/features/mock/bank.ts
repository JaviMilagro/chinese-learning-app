// What the items of a matching part choose from: the letters of their shared
// stimulus, as pictures, words or sentences.

import type { MockStimulus, TestItem } from "../../lib/content-types";
import type { Paper } from "./paper";

export const stimulusOf = (
  paper: Paper,
  { stimulusId }: TestItem,
): MockStimulus | undefined =>
  paper.form.stimuli.find((one) => one.stimulusId === stimulusId);

export const bankOf = (paper: Paper, item: TestItem) =>
  stimulusOf(paper, item)?.bank ?? [];
