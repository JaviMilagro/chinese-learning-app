import { NOTES } from "../../lib/pinyin";

// How a word is said in some place, in brackets of its own or as all there is:
// "(Taiwan pr. [..])", "coll. pr. [..]".
const SAID_ASIDE = /\s*\([^()]*\bpr\. \[[^()]*\)/g;
const SAID = /\bpr\. \[/;

const tidy = (meaning: string) =>
  meaning
    // The measure words, raw: "(CL:個|个[ge4])", or a meaning that is only that.
    .replace(/\s*\(CL:[^)]*\)|^CL:.*$/g, "")
    .replace(NOTES, "")
    // Traditional|simplified: the app teaches the simplified.
    .replace(/\p{Script=Han}+\|(?=\p{Script=Han})/gu, "")
    .replace(/\bsth\b/g, "something")
    .replace(/\bsb\b/g, "somebody")
    .replace(/ {2,}/g, " ")
    .replace(/ (?=[,;)])/g, "")
    .trim();

export const shownMeanings = (meanings: readonly string[]): string[] =>
  meanings
    .map((meaning) => meaning.replace(SAID_ASIDE, ""))
    .filter((meaning) => !SAID.test(meaning))
    .map(tidy)
    .filter((meaning) => meaning !== "");
