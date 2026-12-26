"""Build data/content/quiz/ from scripts/quiz/ and the word cards. The output is byte-identical on
every run and system; scripts/content_check.py checks it.

A file of scripts/quiz/ lists the words of the questions the script builds (the answer first, then
the wrong words; pinyin questions make their own wrong readings) and the questions written by hand:
the right option first, text with pinyin as `word:pinyin` tokens, `_` for a space in the pinyin.

  python scripts/quiz_export.py
"""

import json
import sys
import unicodedata
import zlib
from itertools import permutations
from typing import Any

import items_check as I
import vocab_check as V
import words_export as W
from console import utf8_output

REVIEWED = W.ROOT / "scripts" / "quiz"
OUT = W.ROOT / "data" / "content" / "quiz"
LEVELS = (1, 2, 3)
# where the right option goes, question after question
KEYS = "BCACABABCCBA"
NTH = ("neutral", "first", "second", "third", "fourth")
MARKS = {tone: mark for mark, tone in V.COMBINING.items()}
# the sounds a learner confuses (docs/test-me.md §3.1): initials at the start, finals at the end
INITIALS = (("zh", "z"), ("ch", "c"), ("sh", "s"), ("j", "q"), ("q", "x"), ("b", "p"),
            ("d", "t"), ("g", "k"), ("n", "l"))  # fmt: skip
FINALS = (("ang", "an"), ("eng", "en"), ("ing", "in"), ("uo", "ou"), ("ie", "ei"))
CHIPS = {"read_star_mcq": "Reading", "listen_q_reply": "Listening"}

Item = dict[str, Any]


def toned(base: str, tone: int) -> str:
    """A toneless syllable with its tone mark where vocab_check says it goes."""
    base = base.replace("v", "ü")  # as vocab_check spells it
    if not tone:
        return base
    marked = (
        base[: n + 1] + MARKS[tone] + base[n + 1 :] for n, c in enumerate(base) if c in "aeiouü"
    )
    return next(
        unicodedata.normalize("NFC", s)
        for s in marked
        if V.marked_right(unicodedata.normalize("NFC", s))
    )


def real_syllables() -> set[str]:
    return {r for _, readings in V.CHARS.values() for r in readings}


def swapped(base: str) -> list[tuple[str, str]]:
    """Other syllables a sound away, each with what differs."""
    found = []
    for a, b in INITIALS:
        for old, new in ((a, b), (b, a)):
            if base.startswith(old) and not (len(old) == 1 and base[1:2] == "h"):
                found.append((new + base[len(old) :], f"starts with {old}, not {new}"))
    for a, b in FINALS:
        for old, new in ((a, b), (b, a)):
            if base.endswith(old):
                found.append((base[: -len(old)] + new, f"ends in {old}, not {new}"))
    return found


# how the three readings of a question stand to each other, question after question: the right one
# nearest the other two, a wrong one nearest, or all as far apart. So "pick the middle one" and
# "drop the middle one" both score what guessing does (a test holds the file to it).
SHAPES = ("even", "wrong", "right", "wrong")


def apart(a: str, b: str) -> int:
    """Letters and tone marks to change to turn one reading into the other."""
    one, two = (unicodedata.normalize("NFD", t) for t in (a, b))
    row = list(range(len(two) + 1))
    for i, x in enumerate(one, 1):
        last, row[0] = row[0], i
        for j, y in enumerate(two, 1):
            last, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, last + (x != y))
    return row[-1]


def shape(right: str, one: str, two: str) -> str | None:
    said = (right, one, two)
    far = [sum(apart(a, b) for b in said) for a in said]
    if len(set(far)) == 1:
        return "even"
    if far.count(min(far)) > 1:
        return None
    return "right" if far[0] == min(far) else "wrong"


def changes(pinyin: str) -> list[tuple[str, int, str, str]]:
    """The readings one tone or one sound away, each with the syllable that changes (its place and
    spelling) and what differs."""
    real = real_syllables()
    found = []
    at = 0
    for n, syllable in enumerate(V.tokenize(pinyin)):
        start = pinyin.index(syllable, at)
        at = start + len(syllable)
        base, tone = V.syl(syllable)
        if not tone:
            continue
        others = [(toned(base, t), f"has the {NTH[tone]} tone, not the {NTH[t]}")
                  for t in range(1, 5) if t != tone]  # fmt: skip
        others += [(toned(new, tone), said) for new, said in swapped(base)]
        for other, difference in others:
            if other in real:
                if syllable[0].isupper():
                    other = other[0].upper() + other[1:]
                found.append((pinyin[:start] + other + pinyin[at:], n, syllable, difference))
    return found


def variants(word: str, pinyin: str, heard: bool, turn: int) -> list[tuple[str, str]]:
    """Two wrong readings of a word, in the shape of this question's turn, each with why. A why
    speaks of the right reading and of what differs, never of a reading the learner cannot see."""
    readings = []
    for known in [*I._readings(word), pinyin]:
        try:
            readings.append(I._reading(word, known))
        except ValueError:
            continue

    def wrong(other: str) -> bool:
        alike = heard and I._sounds(word, other) == I._sounds(word, pinyin)
        return I._reading(word, other) not in readings and not alike

    one: dict[str, str] = {}
    two: dict[str, str] = {}  # two changes away: only next to the reading in between
    for first, n, syllable, difference in changes(pinyin):
        if not wrong(first):
            continue
        one[first] = f"{syllable} {difference}"
        for other, m, _, more in changes(first):
            same_kind = m == n and more.split()[0] == difference.split()[0]
            if other == pinyin or same_kind or not wrong(other):
                continue
            original = V.tokenize(pinyin)[m]
            joined = f", and {more}" if m == n else f", and {original} {more}"
            two.setdefault(other, f"{syllable} {difference}{joined}")
    two = {other: said for other, said in two.items() if other not in one}
    pairs = [(a, b) for n, a in enumerate(one) for b in list(one)[n + 1 :]]
    pairs += [(a, b) for a in one for b in two if apart(a, b) == 1]
    seed = zlib.crc32(word.encode())
    for k in range(len(SHAPES)):
        wanted = SHAPES[(turn + k) % len(SHAPES)]
        fits = [pair for pair in pairs if shape(pinyin, *pair) == wanted]
        if fits:
            differs = one | two
            return [(w, f"{word} ({pinyin}): {differs[w]}.") for w in fits[seed % len(fits)]]
    raise ValueError(f"{word}: no two wrong readings")


def tokens(text: str) -> list[dict[str, str | None]]:
    """`我:wǒ 在:zài ____ 。` -> the tokens; punctuation and the gap have no pinyin."""
    found = []
    for part in text.split():
        hanzi, _, pinyin = part.partition(":")
        found.append({"hanzi": hanzi, "pinyin": pinyin.replace("_", " ") or None})
    return found


def printed(text: str) -> tuple[str, list[dict[str, str | None]]]:
    found = tokens(text)
    return "".join(t["hanzi"] or "" for t in found), found


def spoken(found: list[dict[str, str | None]]) -> str:
    return " ".join(t["pinyin"] for t in found if t["pinyin"])


def option(key: str, word: str | None, pinyin: str | None, meaning: str | None) -> Item:
    return {"key": key, "word": word, "pinyin": pinyin, "meaning": meaning}


def placed(n: int, right: Item, wrong: list[tuple[Item, str]]) -> tuple[list[Item], str]:
    """The options, the right one at its letter and each wrong one with why."""
    key = KEYS[n % len(KEYS)]
    others = iter(wrong)
    options = []
    for letter in "ABC":
        if letter == key:
            options.append({**right, "key": letter})
        else:
            wrong_option, why = next(others)
            options.append({**wrong_option, "key": letter, "why": why})
    return options, key


class Level:
    def __init__(self, level: int, cards: dict[int, list[W.Card]], audio: dict[str, str]):
        self.level, self.audio = level, audio
        listed = [c for lv in range(1, level + 1) for c in cards[lv]]
        self.cards = {c["id"]: c for c in listed}
        self.words: dict[str, list[W.Card]] = {}  # a word's cards, the lowest level's first
        for card in listed:
            self.words.setdefault(card["word"], []).append(card)
        self.stimuli: list[Item] = []
        self.readings = 0  # pinyin questions so far
        self.items: list[Item] = []

    def stimulus(self, item: Item, kind: str, **holds: Any) -> None:
        sid = item["itemId"]
        item["stimulusId"] = sid
        self.stimuli.append(
            {"stimulusId": sid, "level": self.level, "section": item["section"],
             "part": item["part"], "kind": kind, "audio": None, "passage": None, "bank": None,
             "mediaAssets": [], **holds}
        )  # fmt: skip

    def recording(self, text: str) -> Item:
        return {"path": self.audio[text], "script": text, "introScript": None, "playCount": 1,
                "pauseBetweenPlaysSec": 0, "durationSec": None, "voices": ["yun"]}  # fmt: skip

    def item(self, slug: str, kind: str, skill: str) -> Item:
        part = I.QUIZ_PARTS.get((kind, self.level)) or I.TYPES[kind].parts[self.level][0]
        section = I.SECTIONS[part[0]]
        item: Item = {
            "itemId": f"hsk{self.level}-qq-{slug}", "stimulusId": None,
            "itemNumber": len(self.items) + 1, "level": self.level, "mode": "quick_quiz",
            "skill": skill, "section": section, "part": part,
        }  # fmt: skip
        if kind in CHIPS and self.level in I.TYPES[kind].parts:  # an exam type of the level
            item["examChip"] = f"HSK {self.level} · {CHIPS[kind]} {part[1]}"
        item |= {
            "type": kind, "grammarId": None,
            "showPinyin": I.shown_pinyin(kind, self.level),
            "prompt": {"hanzi": None, "tokensWithPinyin": None, "gapPinyin": None,
                       "givenWord": None, "image": None, "minChars": None},
            "options": [],
            "answer": {"correctKey": None, "correctOrder": None, "targetChar": None,
                       "strokeDataRef": None},
            "review": {"destination": "retest", "vocabWordId": None, "targetChar": None,
                       "grammarId": None, "transcriptPinyin": None, "oneLineExplanation": None},
        }  # fmt: skip
        self.items.append(item)
        return item

    def choose(self, item: Item, right: Item, wrong: list[tuple[Item, str]]) -> None:
        item["options"], item["answer"]["correctKey"] = placed(len(self.items), right, wrong)

    def word_question(self, kind: str, ids: list[str]) -> None:
        """A question about one word card, the first of `ids`."""
        card, *others = [self.by_id(i) for i in ids]
        word, pinyin, gloss = card["word"], card["pinyin"], card["gloss"]
        syllables = (V.syl(s) for s in V.tokenize(pinyin))
        slug = "".join(f"{base}{tone or ''}" for base, tone in syllables).replace("ü", "v")
        name = kind.removeprefix("read_").replace("_", "-")
        # the characters keep homophones apart (他, 她, 它): a released id never changes
        code = "".join(f"{ord(c):x}" for c in word)
        sense = f"-{card['sense']}" if card["sense"] else ""  # 站 and its later sense
        item = self.item(f"{name}-{slug}-{code}{sense}", kind, I.TYPES[kind].skill)
        item["review"] |= {
            "destination": "vocabulary", "vocabWordId": card["id"],
            "oneLineExplanation": f"{word} ({pinyin}): {gloss}.",
        }  # fmt: skip
        shown = [{"hanzi": word, "pinyin": pinyin if item["showPinyin"] == "all" else None}]
        if kind == "read_meaning_word":
            item["prompt"]["english"] = gloss
            wrong = [
                (
                    option("", o["word"], o["pinyin"], o["gloss"]),
                    f"{o['word']} ({o['pinyin']}) means {o['gloss']}.",
                )
                for o in others
            ]
            self.choose(item, option("", word, pinyin, gloss), wrong)
            return
        if kind != "listen_word_pinyin":
            item["prompt"] |= {"hanzi": word, "tokensWithPinyin": shown}
        if kind == "read_word_meaning":
            wrong = [
                (
                    option("", None, None, o["gloss"]),
                    f"That is the meaning of {o['word']} ({o['pinyin']}).",
                )
                for o in others
            ]
            self.choose(item, option("", None, None, gloss), wrong)
            return
        heard = kind == "listen_word_pinyin"
        if heard:
            if len(self.words[word]) > 1:  # the one recording of the word may say the other
                raise ValueError(f"{word} has two cards: its recording cannot be asked")
            self.stimulus(item, "audio_word", audio=self.recording(word))
            item["review"]["transcriptPinyin"] = pinyin
        wrong = [
            (option("", None, w, None), why)
            for w, why in variants(word, pinyin, heard, self.readings)
        ]
        self.readings += 1
        self.choose(item, option("", None, pinyin, None), wrong)

    def by_id(self, wid: str) -> W.Card:
        if wid not in self.cards:
            ids = " or ".join(c["id"] for c in self.words.get(wid, []))
            raise ValueError(f"{wid}: not a card id; write {ids or 'word|pinyin, as in words/'}")
        return self.cards[wid]

    def card(self, word: str, pinyin: str) -> W.Card:
        found = [c for c in self.words[word] if c["pinyin"] == pinyin]
        if not found:
            raise ValueError(f"{word}: no card reads it {pinyin}")
        return found[0]

    def listed(self, word: str, pinyin: str, meaning: str) -> Item:
        """A hand-written option; a word of the lists is shown with its card's meaning.

        "x" in place of the meaning of such a word says that the card's gloss fills it. A phrase
        that has no card needs its meaning written out.
        """
        if word in self.words:
            meaning = self.card(word, pinyin)["gloss"]
        elif meaning == "x":
            raise ValueError(f'{word} has no card: write its meaning, not "x"')
        return option("", word, pinyin, meaning)

    def written(self, source: Item) -> None:
        """A question written by hand in scripts/quiz/."""
        kind = source["type"]
        skill = source.get("skill") or I.TYPES[kind].skill
        item = self.item(source["id"], kind, skill)
        item["grammarId"] = item["review"]["grammarId"] = source.get("grammarId")
        item["review"]["oneLineExplanation"] = source["explanation"]
        if kind == "order_words":
            self.order(item, source)
            return
        if "passage" in source:
            text, found = printed(source["passage"])
            self.stimulus(item, "reading_passage",
                          passage={"hanzi": text, "tokensWithPinyin": found})  # fmt: skip
            item["review"]["transcriptPinyin"] = spoken(found)
        if "audio" in source:
            text, found = printed(source["audio"].replace("|", " "))
            self.stimulus(item, "audio_sentence", audio=self.recording(text))
            item["review"]["transcriptPinyin"] = spoken(found)
        if "prompt" in source:
            text, found = printed(source["prompt"])
            item["prompt"] |= {"hanzi": text, "tokensWithPinyin": found}
        if kind == "write_char_pinyin":
            self.character(item, source)
            return
        right, *wrong = source["options"]
        options = [(self.listed(*o[:3]), o[3:]) for o in [right, *wrong]]
        self.choose(item, options[0][0], [(found, why[0]) for found, why in options[1:]])
        if I.GAP in (item["prompt"]["hanzi"] or ""):
            filled = [right[1] if t["hanzi"] == I.GAP else t["pinyin"]
                      for t in item["prompt"]["tokensWithPinyin"]]  # fmt: skip
            item["review"]["transcriptPinyin"] = " ".join(p for p in filled if p)
            if skill == "reading":  # a measure word is a word to learn
                item["review"] |= {"destination": "vocabulary",
                                   "vocabWordId": self.card(right[0], right[1])["id"]}  # fmt: skip

    def character(self, item: Item, source: Item) -> None:
        """A sentence with a gap, and the one character to write there from its pinyin."""
        char, said = source["target"], source["gapPinyin"]
        item["prompt"]["gapPinyin"] = said
        item["answer"] |= {"targetChar": char, "strokeDataRef": char}
        filled = [said if t["hanzi"] == I.GAP else t["pinyin"]
                  for t in item["prompt"]["tokensWithPinyin"]]  # fmt: skip
        item["review"] |= {"destination": "writing", "targetChar": char,
                           "transcriptPinyin": " ".join(p for p in filled if p)}  # fmt: skip

    def order(self, item: Item, source: Item) -> None:
        found = tokens(source["tiles"])
        right = [t["hanzi"] for t in found]
        accepted = [right, *(a.split() for a in source.get("also", []))]
        mixed = [list(order) for order in permutations(found)]
        mixed = [order for order in mixed if [t["hanzi"] for t in order] not in accepted]
        item["prompt"]["english"] = source["english"]
        item["prompt"]["tiles"] = mixed[zlib.crc32(item["itemId"].encode()) % len(mixed)]
        item["answer"]["correctOrder"] = right
        if len(accepted) > 1:
            item["answer"]["otherOrders"] = accepted[1:]


def build() -> dict[int, dict[str, list[Item]]]:
    cards = W.build()
    audio = W.clips()
    built = {}
    for level in LEVELS:
        source = json.loads((REVIEWED / f"hsk{level}.json").read_text(encoding="utf-8"))
        quiz = Level(level, cards, audio)
        for kind, entries in source.items():
            if kind == "questions":
                for entry in entries:
                    quiz.written(entry)
            else:
                for words in entries:
                    quiz.word_question(kind, [words] if isinstance(words, str) else words)
        built[level] = {"stimuli": quiz.stimuli, "items": quiz.items}
    return built


def render(doc: dict[str, list[Item]]) -> str:
    """The file, with one stimulus or item per line."""
    blocks = [f'"{name}": {W.render(entries).rstrip()}' for name, entries in doc.items()]
    return "{\n" + ",\n".join(blocks) + "\n}\n"


def main() -> int:
    built = build()
    ids = [item["itemId"] for doc in built.values() for item in doc["items"]]
    errors = W.released_errors(ids, W.lines(REVIEWED / "released_ids.txt"), "quiz")
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    OUT.mkdir(parents=True, exist_ok=True)
    for level, doc in built.items():
        (OUT / f"hsk{level}.json").write_bytes(render(doc).encode("utf-8"))
    print(f"{len(ids)} quiz questions written")
    return 0


if __name__ == "__main__":
    utf8_output()
    sys.exit(main())
