import { expect, test } from "vitest";
import { shownMeanings } from "./meanings";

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
  // The everyday sense comes late in many: none is left out.
  [
    ["all", "everyone", "(of food) salty", "(coll.) stingy"],
    ["all", "everyone", "(of food) salty", "(coll.) stingy"],
  ],
  [
    ["commander-in-chief", "to lead", "graceful", "(coll.) handsome"],
    ["commander-in-chief", "to lead", "graceful", "(coll.) handsome"],
  ],
  [["path (CL:條|条[tiao2],股[gu3])", "CL:個|个[ge4]"], ["path"]],
  // What a note leaves behind at either end.
  [
    ["[jiu3] long", "liquor (CL:瓶[ping2]) "],
    ["long", "liquor"],
  ],
  [["abbr. for 入聲|入声[ru4 sheng1]"], ["abbr. for 入声"]],
  [["Taiwan pr. [bu4fen4]", "part"], ["part"]],
  [["coll. pr. [zuo2 liao5]", "seasoning"], ["seasoning"]],
  [
    ["classifier for buildings (Taiwan pr. [chuang2])"],
    ["classifier for buildings"],
  ],
  [["to rest one's head on (Taiwan pr. [zhen4])"], ["to rest one's head on"]],
  [["amusing (old pr. [gu3 ji1])"], ["amusing"]],
  [["Beijing pr. [zhu2 yi5]", "idea"], ["idea"]],
  [["(coll.) also pr. [re4 teng1 teng1]", "steaming"], ["steaming"]],
  [
    ["absbar", "asthma"],
    ["absbar", "asthma"],
  ],
])("%j is shown as %j", (meanings, shown) => {
  expect(shownMeanings(meanings)).toEqual(shown);
});
