"""Which words the game Tones may use and which tones they have, from the word cards alone.

The rules are those of the games design (spec §3.3): one or two syllables; not recorded inside a
phrase (`say`); no neutral tone; not two third tones. The tone of a syllable is the one the card's
pinyin writes, which for 不 and 一 is the spoken one.
"""

from typing import Any, NamedTuple

import vocab_check as V
import words_export as W

Card = dict[str, Any]


class Word(NamedTuple):
    card: Card
    syllables: list[str]  # toned
    tones: list[int]
    note: str | None  # "bu", "yi", "low3" or None


def cards() -> list[Card]:
    return [c for level in W.LEVELS for c in W.load(W.OUT / f"hsk{level}.json")]


def syllables(pinyin: str) -> list[str]:
    """The written syllables. An erhua -r counts as one, and as having no tone."""
    return V.tokenize(pinyin)


def note(word: str, toned: list[str], tones: list[int]) -> str | None:
    """What the answer explains: the tones of 不 or 一 in the word, else a first third tone
    before another tone (docs/vocabulary.md §5.7)."""
    for char, syllable in zip(word, toned, strict=False):
        for changing, base in (("不", "bu"), ("一", "yi")):
            if char == changing and V.syl(syllable)[0] == base:
                return base
    return "low3" if len(tones) == 2 and tones[0] == 3 and tones[1] != 3 else None


def left_out(card: Card) -> str | None:
    """Why the rules do not allow a card: long, readings, phrase, neutral or 3+3."""
    toned = syllables(card["pinyin"])
    if len(toned) > 2:
        return "long"
    # 谁 is shéi/shuí: which of the two the recording says is not written anywhere.
    if "/" in card["pinyin"]:
        return "readings"
    tones = [V.syl(s)[1] for s in syllables(card["pinyin"])]
    if card["say"]:
        return "phrase"
    if 0 in tones:
        return "neutral"
    return "3+3" if tones == [3, 3] else None


def pool(all_cards: list[Card]) -> list[Word]:
    """The words the rules allow, before their recordings are checked."""
    found = []
    recordings: set[str] = set()
    for card in all_cards:
        toned = syllables(card["pinyin"])
        if left_out(card):
            continue
        # A later sense (过去 again at HSK 3) is the same sound: the first card stands for both.
        if card["audio"]["word"] in recordings:
            continue
        recordings.add(card["audio"]["word"])
        tones = [V.syl(s)[1] for s in toned]
        found.append(Word(card, toned, tones, note(card["word"], toned, tones)))
    return found


def problems(card: Card, tones: list[int], said: str | None) -> list[str]:
    """What an entry of games/tones.json gets wrong about its word card."""
    if why := left_out(card):
        return [f"the game does not use this word ({why})"]
    toned = syllables(card["pinyin"])
    marked = [V.syl(s)[1] for s in toned]
    found = []
    if tones != marked:
        found.append(f"tones {tones}, but {card['pinyin']} has {marked}")
    if said != (wanted := note(card["word"], toned, marked)):
        found.append(f"note {said!r}, but it is {wanted!r}")
    return found
