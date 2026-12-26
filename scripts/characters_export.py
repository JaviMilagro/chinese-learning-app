"""Build data/content/characters/ from the sources. The output is byte-identical on every system.

Sources: the handwriting list of data/hsk/2025/characters.json, the word cards of words_export.py
for example words, sentences and recordings, and the reviewed files of scripts/characters/.
Never edit the output.
"""

import re
import sys
import unicodedata
from typing import Any

import vocab_check as V
import words_export as W

REVIEWED = W.ROOT / "scripts" / "characters"
OUT = W.ROOT / "data" / "content" / "characters"
# content.md "Character card": HSK 1 and 2 share level 2.
LEVELS = (2, 3)
Card = dict[str, Any]


def listed() -> dict[str, Card]:
    """The handwriting characters of HSK 1-3, in the order of characters.json."""
    return {c["char"]: c for c in V.CHARACTERS if c.get("handwriteLevel") in LEVELS}


def split_pinyin(sentence: str, pinyin: str, position: int) -> tuple[str, str, str]:
    """The pinyin before, at and after the character at `position` of the sentence."""
    syllables = V.tokenize(pinyin)
    hanzi = V.HAN.findall(sentence)
    if len(syllables) != len(hanzi):
        raise SystemExit(f"{sentence}: {len(syllables)} syllables for {len(hanzi)} characters")
    index = len(V.HAN.findall(sentence[:position]))
    pinyin = unicodedata.normalize("NFC", pinyin)
    end, low = 0, pinyin.lower()
    for syllable in syllables[: index + 1]:
        start = low.index(syllable.lower(), end)
        end = start + len(syllable)
    before, after = pinyin[:start].strip(" '’"), pinyin[end:].strip(" '’")
    return before, pinyin[start:end], after if re.search(r"\w", after) else ""


def syllable_in(word: str, pinyin: str, char: str) -> str:
    """How the word's pinyin reads the character."""
    return split_pinyin(word, pinyin, word.index(char))[1].lower()


def toneless(pinyin: str) -> str:
    marks = {"\u0304", "\u0301", "\u030c", "\u0300"}
    bare = "".join(c for c in unicodedata.normalize("NFD", pinyin) if c not in marks)
    return unicodedata.normalize("NFC", bare)


def traced_clips() -> dict[str, str]:
    """character -> the clip the Trace screen plays (assets/audio/README.md)."""
    return {
        text: name
        for name, voice, text, screens in W.readme_rows()
        if voice == "Yun" and len(text) == 1 and "WritingTrace" in screens
    }


class Words:
    """What the word cards give a character card."""

    def __init__(self) -> None:
        self.cards = [c for level in W.build().values() for c in level]
        self.sentences = {
            c["example"]["before"] + c["word"] + c["example"]["after"]: c["example"]
            for c in self.cards
        }
        self.clips = W.clips()
        self.traced = traced_clips()

    def pinyin_of(self, word: str, level: int, char: str, pinyin: str) -> str:
        said = (pinyin, toneless(pinyin))  # 行李 xíngli says lǐ in the neutral tone
        for card in self.cards:
            if card["word"] == word and card["level"] <= level:
                found = str(card["pinyin"])
                if syllable_in(word, found, char) in said:
                    return found
        raise SystemExit(f"{char}: no HSK 1-{level} word card {word} reads it {pinyin}")

    def audio_of_char(self, char: str, pinyin: str) -> str | None:
        """A recording of the character: of the Writing screens, or of its own word card."""
        if char in self.traced:
            return self.traced[char]
        for card in self.cards:
            if card["word"] == char and card["pinyin"] == pinyin:
                audio: str | None = card["audio"]["word"]
                return audio
        return None


def written_card(line: str, words: Words) -> Card:
    """A card from a line of cards.txt."""
    fields = [f.strip() for f in line.split("|")]
    if len(fields) not in (5, 7):
        raise SystemExit(f"cards.txt: {line}: 5 or 7 fields")
    char, pinyin, meaning, example, gapped = fields[:5]
    # 爸爸, 妈妈, 哥哥, 姐姐: no word has the character once, so its twin is visible
    rest = (
        gapped.replace(f"_{char}", "_").replace(f"{char}_", "_") if example == char * 2 else gapped
    )
    if gapped.count("_") != 1 or char in rest:
        raise SystemExit(f"{char}: the sentence needs one gap and must not show the character")
    sentence = gapped.replace("_", char)
    if sentence in words.sentences:
        if len(fields) == 7:
            raise SystemExit(f"{char}: '{sentence}' is a word card's example; do not type it again")
        said, english = words.sentences[sentence]["pinyin"], words.sentences[sentence]["english"]
    elif len(fields) == 7:
        said, english = fields[5:]
    else:
        raise SystemExit(f"{char}: '{sentence}' is no word card's example; add pinyin and english")
    before_py, at, after_py = split_pinyin(sentence, said, gapped.index("_"))
    if at.lower() != pinyin:
        raise SystemExit(f"{char}: the sentence reads it {at}, the card {pinyin}")
    before, after = gapped.split("_")
    example, _, phrase_pinyin = example.partition("=")
    if phrase_pinyin and any(c["word"] == example for c in words.cards):
        raise SystemExit(f"{char}: {example} is a word card; do not type its pinyin")
    return {
        "char": char,
        "pinyin": pinyin,
        "meaning": meaning,
        "exampleWord": example,
        "examplePinyin": phrase_pinyin,
        "sentenceBefore": before,
        "sentenceAfter": after,
        "sentenceBeforePinyin": before_py,
        "sentenceAfterPinyin": after_py,
        "sentenceGloss": english,
    }


def export_card(card: Card, info: Card, words: Words) -> Card:
    """One card of shared/schemas/characters.schema.json."""
    char, pinyin = card["char"], card["pinyin"]
    level = info["handwriteLevel"]
    example = card["exampleWord"]
    said = card["examplePinyin"]
    if not said:
        said = words.pinyin_of(example, level, char, pinyin)
    elif syllable_in(example, said, char) not in (pinyin, toneless(pinyin)):
        raise SystemExit(f"{char}: {example} {said} does not read it {pinyin}")
    sentence = card["sentenceBefore"] + char + card["sentenceAfter"]
    return {
        "char": char,
        "pinyin": pinyin,
        "meaning": card["meaning"],
        "level": level,
        "firstLevel": info["level"],
        "exampleWord": {"word": example, "pinyin": said},
        "recall": {
            "before": card["sentenceBefore"],
            "after": card["sentenceAfter"],
            "pinyinBefore": card["sentenceBeforePinyin"],
            "pinyinAfter": card["sentenceAfterPinyin"],
            "english": card["sentenceGloss"],
        },
        "audio": {
            "char": words.audio_of_char(char, pinyin),
            "sentence": words.clips.get(sentence),
        },
    }


def build() -> dict[int, list[Card]]:
    """Every card by level."""
    words = Words()
    chars = listed()
    cards: dict[str, Card] = {}
    typed: dict[str, list[str]] = {}
    for line in W.lines(REVIEWED / "cards.txt"):
        new = written_card(line, words)
        if new["char"] in cards or new["char"] not in chars:
            raise SystemExit(f"cards.txt: {new['char']} is written twice or not on the list")
        cards[new["char"]] = new
        fields = [f.strip() for f in line.split("|")]
        if len(fields) == 7:  # a typed sentence: the same on every line that uses it
            sentence = fields[4].replace("_", fields[0])
            if typed.setdefault(sentence, fields[5:]) != fields[5:]:
                raise SystemExit(f"cards.txt: '{sentence}' is written in two different ways")
    missing = "".join(c for c in chars if c not in cards)
    if missing:
        raise SystemExit(f"cards.txt: no card for {missing}")
    built: dict[int, list[Card]] = {level: [] for level in LEVELS}
    for char, info in chars.items():
        built[info["handwriteLevel"]].append(export_card(cards[char], info, words))
    return built


def decompositions() -> dict[str, str]:
    """character -> its ideographic description, from the extract of Make Me a Hanzi."""
    rows = W.lines(REVIEWED / "mmah" / "decompositions.txt")
    return dict(row.split("\t") for row in rows)


def components(char: str, known: dict[str, str], whole: set[str]) -> set[str]:
    """The character and every component visible in it. A `whole` character is not taken apart."""
    found = {char}
    if char not in whole:
        for part in known.get(char, ""):
            # not the layout marks (U+2FF0-U+2FFF) or the mark for an unknown part
            if part != char and part != "？" and not "\u2ff0" <= part <= "\u2fff":
                found |= components(part, known, whole)
    return found


def groups() -> dict[str, list[Any]]:
    """The component groups and look-alike pairs of groups.txt. The members of a component group
    are every card that visibly has the component (docs/contracts/content.md)."""
    chars = listed()
    known = decompositions()
    missing = "".join(c for c in chars if c not in known)
    if missing:
        raise SystemExit(f"decompositions.txt: nothing for {missing}")
    rows = [line.split() for line in W.lines(REVIEWED / "groups.txt")]
    for row in rows:
        if row[0] not in ("!", "%"):
            continue
        fewest = 3 if row[0] == "!" else 4
        misread = row[0] == "%" and row[1] not in known
        if len(row) < fewest or len(row[1]) != 1 or misread:
            raise SystemExit(f"groups.txt: '{' '.join(row)}': one shape and its reason")
    whole = {row[1] for row in rows if row[0] == "!"}
    known.update({row[1]: row[2] for row in rows if row[0] == "%"})
    parts = {c: components(c, known, whole) for c in chars}
    found: dict[str, list[Any]] = {"components": [], "lookalikes": []}
    for fields in rows:
        line = " ".join(fields)
        if fields[0] in ("!", "%"):
            continue
        if fields[0] == "=" and len(fields) == 3:
            pair = fields[1:]
            if set(pair) - set(chars) or pair[0] == pair[1]:
                raise SystemExit(f"groups.txt: '{line}': two different characters of the cards")
            found["lookalikes"].append(pair)
            continue
        if len(fields) != 3:
            raise SystemExit(f"groups.txt: cannot read '{line}'")
        forms, pinyin, name = fields
        members = [c for c in chars if parts[c] & set(forms.split("|"))]
        if not members:
            raise SystemExit(f"groups.txt: '{line}': no card has it")
        found["components"].append(
            {
                "component": forms.split("|")[0],
                "name": name.replace("_", " "),
                "pinyin": pinyin,
                "chars": members,
            }
        )
    return found


def render_groups(found: dict[str, list[Any]]) -> str:
    """One group or pair per line."""
    parts = []
    for key, items in found.items():
        parts.append(f'"{key}": ' + W.render(items).rstrip("\n"))
    return "{\n" + ",\n".join(parts) + "\n}\n"


def main() -> int:
    built = build()
    ids = [card["char"] for level in LEVELS for card in built[level]]
    errors = W.released_errors(ids, W.lines(REVIEWED / "released_ids.txt"), "characters")
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    found = groups()
    OUT.mkdir(parents=True, exist_ok=True)
    for level in LEVELS:
        (OUT / f"hsk{level}.json").write_bytes(W.render(built[level]).encode("utf-8"))
    (OUT / "groups.json").write_bytes(render_groups(found).encode("utf-8"))
    print(f"{len(ids)} character cards written")
    return 0


if __name__ == "__main__":
    sys.exit(main())
