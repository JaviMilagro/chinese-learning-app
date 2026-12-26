import { expect, test } from "vitest";
import { shortMeanings } from "./meanings";

test.each([
  [["used in the same way as 把[ba3]"], ["used in the same way as 把"]],
  [
    ["to take sth", "to instruct sb to do sth", "(sb else's)"],
    [
      "to take something",
      "to instruct somebody to do something",
      "(somebody else's)",
    ],
  ],
  [
    ["one", "two", "three", "four"],
    ["one", "two", "three"],
  ],
  [["path (CL:條|条[tiao2],股[gu3])"], ["path (CL:条,股)"]],
  [["Taiwan pr. [bu4fen4]", "part"], ["part"]],
  [
    ["absbar", "asthma"],
    ["absbar", "asthma"],
  ],
])("%j is shown as %j", (meanings, shown) => {
  expect(shortMeanings(meanings)).toEqual(shown);
});
