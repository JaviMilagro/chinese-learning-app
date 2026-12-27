"""The rules of quiz and mock files that a schema cannot express; content_check.py runs them.

Contracts: docs/test-me.md §2, §3.2 and §5, docs/hsk-exam-format.md §12.3 and
docs/contracts/content.md.
"""

from __future__ import annotations

import itertools
import json
import re
import unicodedata
from collections import Counter
from collections.abc import Iterator
from contextlib import contextmanager
from typing import TYPE_CHECKING, Any, NamedTuple

import vocab_check as V

if TYPE_CHECKING:
    from content_check import Checker


class Kind(NamedTuple):
    parts: dict[int, tuple[str, ...]]  # docs/test-me.md §3.2: the levels and parts that use it
    stimuli: tuple[str, ...] = ()  # the kinds of stimulus it hangs from; none when empty
    prompt: tuple[str, ...] = ()  # the prompt fields it has; every other one is null
    answers: str = "options"  # options (A-C), bank (a letter), char (written), order or none
    own_audio: bool = False  # the item has a recording of its own
    pictures: bool = False  # nothing printed to read, so never pinyin
    skill: str = ""  # the one Quick Quiz skill a quiz-only type practises
    shows: str = "word"  # what an option shows: a word, its meaning or its pinyin


TEXT = ("hanzi",)
SPOKEN = ("audio_sentence", "audio_dialogue", "audio_monologue")
# HSK 1-3. A type or level is refused until its rules are written here.
TYPES = {
    "listen_pic_choice": Kind({1: ("L1",), 2: ("L1",)}, ("audio_sentence",), pictures=True),
    "listen_pic_match": Kind({1: ("L3",), 2: ("L2",), 3: ("L1",)}, ("bank_pictures",),
                             answers="bank", own_audio=True, pictures=True),
    "listen_q_reply": Kind({1: ("L2",)}, ("audio_sentence",), skill="listening"),
    "listen_text_choice": Kind({1: ("L4",), 2: ("L3",), 3: ("L2", "L3")}, SPOKEN, own_audio=True,
                              skill="listening"),
    "read_pic_match": Kind({1: ("R1",), 2: ("R1",)}, ("bank_pictures",), TEXT, "bank"),
    "read_reply_match": Kind({1: ("R2",), 2: ("R3",), 3: ("R1",)}, ("bank_replies",), TEXT, "bank"),
    "read_word_bank": Kind({1: ("R3",), 2: ("R2",), 3: ("R2",)}, ("bank_words",), TEXT, "bank"),
    "read_star_mcq": Kind({1: ("R4",), 2: ("R4",), 3: ("R3",)}, ("reading_passage",), TEXT,
                          skill="reading"),
    "read_connector_gap": Kind({3: ("R2",)}, prompt=TEXT, skill="grammar"),  # Quick Quiz only
    "write_component": Kind({2: ("W1",)}, ("bank_words",), ("image", "gapPinyin"), "bank"),
    "write_char_pinyin": Kind({2: ("W2",), 3: ("W1",)}, prompt=("hanzi", "gapPinyin"),
                              answers="char"),
    "write_photo_sentence": Kind({3: ("W2",)}, prompt=("image", "givenWord"), answers="none"),
    # docs/test-me.md §5.6: Quick Quiz only; each takes the exam part nearest to it
    "read_word_meaning": Kind({1: ("R3",), 2: ("R2",), 3: ("R2",)}, prompt=TEXT,
                              skill="reading", shows="meaning"),
    "read_meaning_word": Kind({1: ("R3",), 2: ("R2",), 3: ("R2",)}, prompt=("english",),
                              skill="reading"),
    "read_word_pinyin": Kind({1: ("R1",), 2: ("R1",)}, prompt=TEXT, pictures=True,
                             skill="pinyin", shows="pinyin"),
    "listen_word_pinyin": Kind({1: ("L1",), 2: ("L1",)}, ("audio_word",), pictures=True,
                               skill="pinyin", shows="pinyin"),
    "read_gap_choice": Kind({1: ("R3",), 2: ("R2",), 3: ("R2",)}, prompt=TEXT),
    "order_words": Kind({1: ("R2",), 2: ("R3",), 3: ("W1",)}, prompt=("english", "tiles"),
                        answers="order", skill="grammar"),
}  # fmt: skip
QUIZ_ONLY = {"read_connector_gap", "read_word_meaning", "read_meaning_word", "read_word_pinyin",
             "listen_word_pinyin", "read_gap_choice", "order_words"}  # fmt: skip
# where a quiz takes a type the exam of that level does not have: the nearest part (§5.6)
QUIZ_PARTS = {("listen_q_reply", 2): "L3"}
# the types whose sentence has a gap, and the one way it is written (docs/test-me.md §5.2)
GAPPED = {"write_char_pinyin", "read_word_bank", "read_connector_gap", "read_gap_choice"}
# the types that ask about one word card, which review.vocabWordId names
WORD_TYPES = {"read_word_meaning", "read_meaning_word", "read_word_pinyin", "listen_word_pinyin"}
GAP = "____"
# docs/test-me.md §4.1: the Quick Quiz skills offered at each level
SKILLS = {
    1: ("reading", "pinyin", "grammar", "listening"),
    2: ("reading", "pinyin", "grammar", "listening"),
    3: ("reading", "grammar", "listening", "chars"),
}
# the hub offers 20 questions of any one skill, and a second go should not repeat the first
MIN_PER_SKILL = 25
SECTIONS = {"L": "listening", "R": "reading", "W": "writing"}
# a run of Chinese with its punctuation, and the pinyin in brackets that must follow it
RUN = re.compile(f"{V.HAN.pattern}(?:{V.HAN.pattern}|[，。！？、…：；“”])*")
SAID = re.compile(r"\s*[(（]([^()（）]*)[)）]")
# where a clause ends: no tone change and no word reaches across
CLAUSE = re.compile(r"[，。！？；：、…,.!?;:—\n]+")
SPEAKER = re.compile(r"[男女问]：")
TURN = re.compile(r"[男女]：")
WHO = re.compile(r"[男女]：")
Token = tuple[str, str]  # a word as the writer split it, and its pinyin
# readings the HSK lists do not hold, which a learner may still know: never a wrong option
MORE_READINGS = {"喝": "hè", "车": "jū", "说": "shuì", "给": "jǐ", "长": "zhǎng", "还": "huán"}


def hanzi(text: str) -> str:
    return "".join(V.HAN.findall(text))


def bare(text: str) -> str:
    """What a learner can tell apart: no punctuation, spaces or invisible characters."""
    text = unicodedata.normalize("NFKC", text)
    return "".join(c for c in text if unicodedata.category(c)[0] in "LN")


@contextmanager
def named(check: Checker, name: str) -> Iterator[None]:
    """Every message about an item or a stimulus says which, after its file."""
    file = check.where
    check.where = f"{file}: {name}"
    try:
        yield
    finally:
        check.where = file


def quiz(check: Checker, doc: Any, level: str) -> None:
    prefix = f"hsk{level}-qq-"
    _file(check, doc, int(level), "quick_quiz", prefix, prefix)


def exam(check: Checker, doc: Any, form_id: str) -> None:
    lv, length = doc["level"], doc["length"]
    check.need(doc["formId"] == form_id, "formId differs from the file name")
    check.need(form_id.startswith(f"hsk{lv}-{length}-"), "formId, level and length differ")
    _file(check, doc, lv, length, f"{form_id}/{{part}}/", f"{form_id}/{{part}}/s")
    # content.md "Quiz and exam items": the counts per part equal exam-formats.json
    sections = check.formats.get(lv, {}).get("sections" if length == "full" else "miniSections")
    want = {p["id"]: p["items"] for s in sections or [] for p in s["parts"]}
    got = dict(Counter(i["part"] for i in doc["items"]))
    check.need(got == want, f"items per part {got}, exam-formats.json says {want}")
    numbers = [i["itemNumber"] for i in doc["items"]]
    check.need(len(numbers) == len(set(numbers)), "two items have the same itemNumber")


def shown_pinyin(name: str, lv: int) -> str:
    """docs/test-me.md §2.1 and docs/hsk-exam-format.md §12.3 rule 3."""
    if lv <= 2:
        return "none" if TYPES[name].pictures else "all"
    return "gap_only" if name == "write_char_pinyin" else "none"


def _file(check: Checker, doc: Any, lv: int, length: str, item_at: str, stim_at: str) -> None:
    if lv > 3:
        check.need(False, f"no rules yet for HSK {lv} items")
        return
    stimuli = {s["stimulusId"]: s for s in doc["stimuli"]}
    users: dict[str, list[Any]] = {sid: [] for sid in stimuli}
    for item in doc["items"]:
        if item["stimulusId"] in users:
            users[item["stimulusId"]].append(item)
    for s in doc["stimuli"]:
        sid = s["stimulusId"]
        with named(check, sid):
            check.unique("stimulus", sid)
            start = stim_at.format(part=s["part"])
            ok = s["level"] == lv and sid.startswith(start)
            check.need(ok, f"id or level: the id starts with {start}, the level is {lv}")
            _stimulus(check, s, users[sid], lv, length)
    asked: dict[str, str] = {}
    for item in doc["items"]:
        with named(check, item["itemId"]):
            _item(check, item, stimuli, lv, length, item_at.format(part=item["part"]))
            question = _question(item, stimuli.get(item["stimulusId"]))
            first = asked.setdefault(question, item["itemId"])
            check.need(first == item["itemId"], f"the same question as {first}")
    if length != "quick_quiz":
        _give_aways(check, doc["items"], users)
    else:  # no letter is right more than half the time
        keys = [i["answer"]["correctKey"] for i in doc["items"] if i["options"]]
        most = max(Counter(keys).values(), default=0)
        check.need(len(keys) < 6 or most * 2 <= len(keys), "a letter is right too often: vary them")
        _shuffled(check, doc["items"])
        for skill in SKILLS[lv]:
            of_skill = sum(i["skill"] == skill for i in doc["items"])
            said = f"{of_skill} {skill} questions: a level needs {MIN_PER_SKILL} of each skill"
            check.need(of_skill >= MIN_PER_SKILL, said)


def _shuffled(check: Checker, items: list[Any]) -> None:
    """Word tiles are not shown reversed, or in any one pattern, question after question."""
    patterns: list[tuple[int, ...]] = []
    for item in items:
        shown = [t["hanzi"] for t in item["prompt"].get("tiles", [])]
        right = item["answer"]["correctOrder"] or []
        if shown and sorted(shown) == sorted(right):
            patterns.append(tuple(right.index(word) for word in shown))
    most = len(patterns) // 2 if len(patterns) >= 6 else len(patterns) - 1
    back = sum(p == tuple(range(len(p)))[::-1] for p in patterns)
    often = max(Counter(patterns).values(), default=0)
    ok = len(patterns) < 3 or max(back, often) <= most
    check.need(ok, "the tiles are mixed the same way too often")


def _question(item: Any, stimulus: Any) -> str:
    """What the learner is asked, whichever answer is keyed. A bank is asked by its prompts."""
    stimulus = stimulus or {}
    prompt = item["prompt"]
    scripts = [
        (source or {}).get("script", "") for source in (stimulus.get("audio"), item.get("audio"))
    ]
    passage = (stimulus.get("passage") or {}).get("hanzi", "")
    printed = [bare(t or "") for t in (prompt["hanzi"], prompt["givenWord"], passage, *scripts)]
    printed += [prompt.get("english", ""), *sorted(t["hanzi"] for t in prompt.get("tiles", []))]
    options = sorted(
        bare(o.get("word") or "") or o.get("image") or o.get("meaning") or o.get("pinyin") or ""
        for o in item["options"]
    )
    return json.dumps([item["type"], printed, prompt["image"], prompt["gapPinyin"], options])


def _give_aways(check: Checker, items: list[Any], users: dict[str, list[Any]]) -> None:
    keys = [i["answer"]["correctKey"] for i in items if i["options"]]
    check.need(len(keys) < 3 or len(set(keys)) > 1, f"every right option is {keys[:1]}: vary them")
    for sid, asked in users.items():
        ordered = sorted(asked, key=lambda i: i["itemNumber"])
        letters = [i["answer"]["correctKey"] or "" for i in ordered if not i["options"]]
        plain = len(letters) >= 3 and letters == sorted(letters)
        check.need(not plain, f"{sid}: the answers run in the order of the letters: shuffle them")


def _audio(check: Checker, audio: Any, lv: int, length: str) -> None:
    # content.md: a mock is complete or it is not shipped; docs/test-me.md §6: plays by level
    if length != "quick_quiz":
        recorded = audio["path"] is not None or check.draft
        check.need(recorded, "no audio: a mock is recorded before it ships")
        plays = check.formats.get(lv, {}).get("listenPlays")
        check.need(audio["playCount"] == plays, f"playCount is {plays} at HSK {lv}")
    else:  # the learner replays at will; a quiz shows no silent question
        check.need(audio["path"] is not None, "no audio: a quiz plays recordings that exist")
        check.need(audio["playCount"] == 1, "playCount is 1 in a quiz")
    if length == "quick_quiz":
        check.says("audio", audio["path"], audio["script"])
    else:
        _says_it(check, audio["path"], audio["script"])
        readers = check.readers.get(audio["path"] or "")
        matches = readers in (None, audio["voices"])
        check.need(matches, f"voices is {readers}: who reads {audio['path']}")
    check.chinese(audio["script"])
    check.text(lv, audio["script"])
    # the exam's own instruction: Chinese, at any level
    if intro := audio["introScript"]:
        check.need(bool(V.HAN.search(intro)), f"introScript {intro!r} is in Chinese")
        check.chinese(intro)


def _says_it(check: Checker, path: str | None, script: str) -> None:
    """男： and 女： say who speaks and are not spoken (问： is). The manifest writes a clip of
    two voices as "first / second, 8 s", or, for a clip of two readers, as the script with its
    marks."""
    lines = " / ".join(filter(None, WHO.split(script)))
    recorded = check.recorded.get(path or "", set())
    marked = len(check.readers.get(path or "") or []) == 2 and script in recorded
    if not marked and not any(re.sub(r", [0-9]+ s$", "", text) == lines for text in recorded):
        check.says("audio", path, WHO.sub("", script))


def _syllables(word: str, pinyin: str) -> list[str]:
    """The syllables of one token; an erhua token may be its r alone (ValueError if unreadable)."""
    head = pinyin.split()
    if word.endswith("儿") and head[-1:] == ["r"]:
        return [*_syllables("", " ".join(head[:-1])), "r"]
    return [s.lower() for s in V.tokenize(pinyin)]


def _written(text: str, pinyin: str) -> list[Token]:
    """The words of a plain pinyin string: one when the text is a dictionary word, else as the
    writer spaced it, each over as many hanzi as it has syllables."""
    rest = hanzi(text)
    whole = [(rest, pinyin)]
    if rest in V.WORDS:
        return whole
    tokens: list[Token] = []
    for chunk in pinyin.split():
        try:
            n = len(_syllables("儿" if chunk == "r" else "", chunk))
        except ValueError:
            return whole  # _read says what is wrong with it
        if n > len(rest):
            return whole
        if n:
            tokens.append((rest[:n], chunk))
            rest = rest[n:]
    return whole if rest else tokens


def _read(text: str, tokens: list[Token]) -> tuple[list[str], list[str]]:
    """Errors and warnings for the pinyin of `text`, the one way items feed the rule: clause by
    clause, and the dictionary asked about each token and never across two."""
    hz = V.HAN.findall(text)
    said: list[tuple[int, str]] = []  # per hanzi: its token and syllable
    for n, (word, pinyin) in enumerate(tokens):
        chars = V.HAN.findall(word)
        if not chars:
            continue
        try:
            syllables = _syllables(word, pinyin)
        except ValueError as e:
            return [str(e)], []
        if len(syllables) != len(chars):
            count = f"{len(syllables)} syllables for {len(chars)} hanzi"
            return [f"pinyin {pinyin} has {count}: {word}"], []
        said += [(n, s) for s in syllables]
    if "".join(w for word, _ in tokens for w in V.HAN.findall(word)) != "".join(hz):
        return ["the pinyin cannot be lined up with the characters, so it is not checked"], []
    errors: list[str] = []
    warns: list[str] = []
    pos = 0
    for clause in CLAUSE.split(text):
        chars = V.HAN.findall(clause)
        here = range(pos, pos + len(chars))
        pos = here.stop
        words: list[str] = []
        for _, group in itertools.groupby(here, key=lambda i: said[i][0]):
            word = "".join(hz[i] for i in group)
            known = len(word) == 1 or word in V.WORDS or word in V.NAMES
            words += [word] if known else V.segment(word)
        V.read_words(words, chars, [said[i][1] for i in here], errors, warns, split=True)
    return errors, warns


def _plain(text: str, pinyin: str) -> tuple[list[str], list[str]]:
    """_read for a plain string, with a warning where the card rule, which takes each clause as
    one string, reads it otherwise (the writer spaced a word apart: yín xíng for 银行)."""
    errors, warns = _read(text, _written(text, pinyin))
    if not errors:
        whole = _read(text, [(hanzi(text), pinyin)])[0]
        warns += [f"read as one string: {e}" for e in whole[:1]]
    return errors, warns


def _heard(check: Checker, text: str, said: list[Token] | str) -> None:
    """Check the pinyin of `text`: the writer's tokens, or a plain string."""
    check.chinese(text)
    if not check.lettered(text):
        check.report(text, *(_plain(text, said) if isinstance(said, str) else _read(text, said)))


def _split(tokens: list[Token], at: int) -> list[Token]:
    """The tokens, with one that runs over hanzi number `at` cut there. One whose pinyin does not
    fit its characters stays whole, and _read reports it."""
    seen = 0
    for n, (word, pinyin) in enumerate(tokens):
        chars = V.HAN.findall(word)
        k = at - seen
        seen += len(chars)
        if 0 < k < len(chars):
            try:
                syllables = _syllables(word, pinyin)
            except ValueError:
                break
            if len(syllables) != len(chars):
                break
            head = ("".join(chars[:k]), " ".join(syllables[:k]))
            tail = ("".join(chars[k:]), " ".join(syllables[k:]))
            return [*tokens[:n], head, tail, *tokens[n + 1 :]]
    return tokens


def _fill(text: str, tokens: list[Token], answer: list[Token]) -> list[Token]:
    """The tokens of a gapped sentence with the answer's where the gap is."""
    before = len(V.HAN.findall(text.split(GAP)[0]))
    filled: list[Token] = []
    seen = 0
    for word, pinyin in _split(tokens, before):
        chars = V.HAN.findall(word)
        if chars and seen == before:
            filled += answer
        if chars:
            filled.append((word, pinyin))
            seen += len(chars)
    return filled + answer if seen == before else filled


def _tokens(
    check: Checker, text: str, tokens: Any, shown: bool, answer: list[Token] | None = None
) -> None:
    """The words of `text` with their pinyin, which printed text needs where pinyin is shown.
    A gap is filled with the `answer` before the pinyin is read."""
    if tokens is None:
        check.need(not shown, "tokensWithPinyin is needed where pinyin is shown")
        return
    spelt = "".join(t["hanzi"] for t in tokens)
    check.need(bare(spelt) == bare(text), f"tokensWithPinyin do not spell the text: {text}")
    chinese = [t for t in tokens if V.HAN.search(t["hanzi"])]
    said = [(t["hanzi"], t["pinyin"]) for t in chinese if t["pinyin"]]
    missing = [t["hanzi"] for t in chinese if not t["pinyin"]]
    if shown or said:
        for word in missing:
            check.need(False, f"no pinyin over {word}")
    if said and not missing:
        if answer:
            said = _fill(text, said, answer)
            text = text.replace(GAP, "".join(word for word, _ in answer))
        else:
            text = text.replace(GAP, "，")  # nothing known to fill it: judge each side alone
        _heard(check, text, said)


def _dictionary(word: str) -> list[Token]:
    """A word's first dictionary reading, one token per character."""
    options = V.readings_for(word)
    if options:
        return list(zip(word, options[0], strict=False))
    return [(c, r) for c in word for r in sorted(V.CHARS.get(c, (0, set()))[1])[:1]]


def _answer_tokens(item: Any, stimulus: Any) -> list[Token]:
    """What goes in the gap, with its pinyin."""
    correct, target = item["answer"]["correctKey"], item["answer"]["targetChar"]
    if target:
        said = item["prompt"]["gapPinyin"]
        return [(target, said)] if said else []
    for o in item["options"]:
        if o["key"] == correct and o.get("word"):
            return [(o["word"], o["pinyin"])] if o.get("pinyin") else _dictionary(o["word"])
    for b in (stimulus or {}).get("bank") or []:
        if b["letter"] == correct and b.get("word"):
            tokens = b.get("tokensWithPinyin") or []
            if tokens and all(t["pinyin"] for t in tokens):
                return [(t["hanzi"], t["pinyin"]) for t in tokens]
            return _dictionary(b["word"])
    return []


def _gap_pinyin(check: Checker, sentence: str, at: int, said: str, target: str) -> None:
    """The pinyin over a gap where no other word has any: the dictionary's words and readings
    around it, and only the word that holds hanzi number `at` is reported."""
    for clause in CLAUSE.split(sentence):
        chars = V.HAN.findall(clause)
        if at < len(chars):
            break
        at -= len(chars)
    words = V.segment(clause)
    readings = [
        V.readings_for(w) or [[r] for r in V.CHARS.get(w, (0, set()))[1]] or [["a"] * len(w)]
        for w in words
    ]
    ends = itertools.accumulate(map(len, words))
    n = next(i for i, end in enumerate(ends) if at < end)
    try:
        syllables = _syllables(target, said)
    except ValueError as e:
        check.need(False, f"prompt.gapPinyin: {e}")
        return
    if len(syllables) != 1:
        check.need(False, f"prompt.gapPinyin {said} is one syllable, for {target}")
        return
    errors: list[str] = []
    warns: list[str] = []
    for option in readings[n]:
        heard = [s for m, r in enumerate(readings) for s in (option if m == n else r[0])]
        heard[at] = syllables[0]
        errors, warns = [], []
        V.read_words(words, chars, heard, errors, warns, only=at)
        if not errors:
            check.report(sentence, [], warns)
            return
    check.need(False, f"prompt.gapPinyin {said} is not read so in {sentence}: {errors[0]}")


def _transcript(check: Checker, said: str, texts: list[str]) -> None:
    """review.transcriptPinyin spells the sentence, a recording or the passage of its item."""
    try:
        count = len(V.tokenize(said))
    except ValueError as e:
        check.need(False, f"review.transcriptPinyin: {e}")
        return
    texts = [t for text in texts for t in (text, SPEAKER.sub("", text))]
    found = [t for t in dict.fromkeys(texts) if len(V.HAN.findall(t)) == count]
    if not found:
        check.need(False, f"review.transcriptPinyin spells no text of the item: {said}")
        return
    read = [(text, _plain(text, said)) for text in found]
    text, result = next((r for r in read if not r[1][0]), read[0])
    check.report(text, *result)


def _stimulus(check: Checker, s: Any, users: list[Any], lv: int, length: str) -> None:
    kind = s["kind"]
    check.need(bool(users), "no item uses this stimulus")
    holds = (
        "bank" if kind.startswith("bank_") else "passage" if kind == "reading_passage" else "audio"
    )
    for field in ("audio", "passage", "bank"):
        right = (s[field] is not None) == (field == holds)
        check.need(right, f"a {kind} stimulus holds {holds} only")
    if s["audio"]:
        _audio(check, s["audio"], lv, length)
        # a question asked in the shared recording serves one item
        asks = s["audio"]["script"].count("问：")
        waiting = [u for u in users if u["type"] == "listen_text_choice" and not u.get("audio")]
        ok = not asks or len(waiting) <= asks
        check.need(
            ok, f"{len(waiting)} items without their own audio, the script asks {asks}: 问："
        )
    if passage := s["passage"]:
        check.chinese(passage["hanzi"])
        check.text(lv, passage["hanzi"])
        _tokens(check, passage["hanzi"], passage["tokensWithPinyin"], lv <= 2)
    if s["bank"] and users:
        _bank(check, s, users, lv, length)


def _bank(check: Checker, s: Any, users: list[Any], lv: int, length: str) -> None:
    # docs/hsk-exam-format.md §12.3: A-F with one unused; docs/test-me.md §2.2: A-D in a mini mock
    kind, bank = s["kind"], s["bank"]
    letters = [b["letter"] for b in bank]
    check.need(letters == list("ABCDEF"[: len(bank)]), "bank letters run A, B, C")
    sizes = {"full": (6,), "mini": (4,)}.get(length, (4, 6))
    wanted_size = " or ".join(map(str, sizes))
    check.need(len(bank) in sizes, f"a {length} bank has {wanted_size} entries, not {len(bank)}")
    free = [b["letter"] for b in bank if not b["isSpare"]]
    spares = len(bank) - len(free)
    needed = "exactly one" if length == "full" else "at least one"
    ok = spares == 1 if length == "full" else spares >= 1
    check.need(ok, f"{spares} spare entries: {needed} is spare")
    answers = [u["answer"]["correctKey"] for u in users]
    once = len(answers) == len(set(answers)) and set(answers) <= set(free)
    check.need(once, f"each answer is its own letter and never the spare: {answers}")
    if length != "quick_quiz":  # a mock asks every entry but the spares
        check.need(len(answers) == len(free), f"{len(answers)} items for {len(free)} letters")
    component = any(u["type"] == "write_component" for u in users)
    wanted = {"bank_pictures": "image", "bank_replies": "tokensWithPinyin"}.get(kind, "word")
    seen = []
    for b in bank:
        where = f"entry {b['letter']}"
        has = [f for f in ("word", "image", "tokensWithPinyin") if b.get(f)]
        extra = {"tokensWithPinyin"} if wanted == "word" and not component else set()
        ok = wanted in has and set(has) <= {wanted} | extra
        check.need(ok, f"{where}: a {kind} entry is its {wanted}")
        if not ok:
            continue
        tokens = b.get("tokensWithPinyin")
        said = b.get("word") or "".join(t["hanzi"] for t in tokens or [])
        seen.append(bare(said) if said else b["image"])
        readable = wanted == "image" or bool(V.HAN.search(said))
        check.need(readable, f"{where}: its {wanted} is Chinese")
        if component:  # docs/test-me.md §5.5: a component is no word, so no ceiling
            check.need(len(said) == 1, f"{where}: a component is one character")
        elif said:
            with named(check, where):
                check.chinese(said)
                check.text(lv, said)
                _tokens(check, said, tokens, lv <= 2)
    check.need(len(seen) == len(set(seen)), "two entries are the same")


def _item(check: Checker, item: Any, stimuli: Any, lv: int, length: str, prefix: str) -> None:
    iid, kind, part = item["itemId"], TYPES[item["type"]], item["part"]
    prompt, answer, sid = item["prompt"], item["answer"], item["stimulusId"]
    name, mode = item["type"], "quick_quiz" if length == "quick_quiz" else "mock"
    check.unique("item", iid)
    check.need(iid.startswith(prefix), f"id must start with {prefix}")
    check.need(item["level"] == lv and item["mode"] == mode, f"level or mode: {lv}, {mode}")
    # docs/test-me.md §4.1: quiz questions carry their skill
    skill = item.get("skill")
    if mode == "quick_quiz":
        offered = ", ".join(SKILLS[lv])
        check.need(skill in SKILLS[lv], f"skill is {skill}: a quiz item has one of {offered}")
        # docs/test-me.md §5.3: the grammar point is what progress is counted on
        named = skill != "grammar" or item["grammarId"] is not None
        check.need(named, "a grammar question names its grammarId")
    else:
        check.need(skill is None, "a mock item has no skill: it is for quizzes")
    if kind.skill and mode == "quick_quiz":
        check.need(skill == kind.skill, f"a {name} practises {kind.skill}")
    if name in QUIZ_ONLY - {"read_connector_gap"}:
        check.need("examChip" not in item, f"a {name} is no exam type: no examChip")
    section = SECTIONS.get(part[0])
    check.need(item["section"] == section, f"section of {part} is {section}")
    quiz_only = mode == "quick_quiz" and part == QUIZ_PARTS.get((name, lv))
    used = part in kind.parts.get(lv, ()) or quiz_only
    check.need(used, f"HSK {lv} {part} has no {name} questions")
    check.need(mode == "quick_quiz" or name not in QUIZ_ONLY, f"{name} is not an exam type")
    # docs/test-me.md §5.6: the exam of that level has no such question
    check.need(not quiz_only or "examChip" not in item, f"HSK {lv} has no {name}: no examChip")
    # docs/test-me.md §3.1 and §5.2
    if chip := item.get("examChip"):
        label = f"HSK {lv} · {item['section'].title()} {part[1]}"
        check.need(mode == "quick_quiz" and chip == label, f"examChip is {label}, in a quiz")

    stimulus = stimuli.get(sid)
    wanted_kinds = " or ".join(kind.stimuli)
    if not kind.stimuli:
        check.need(sid is None, f"{name} has no stimulus: stimulusId is null")
    elif sid is not None and stimulus is None:
        check.need(False, f"stimulusId {sid} is not among the stimuli of the file")
    else:
        ok = stimulus is not None and stimulus["kind"] in kind.stimuli
        check.need(ok, f"needs a stimulus of kind {wanted_kinds}")
    if stimulus:
        same = (stimulus["section"], stimulus["part"]) == (item["section"], part)
        check.need(same, "its stimulus is of another part")
    audio = item.get("audio")
    if audio:
        check.need(kind.own_audio, f"{name} has no audio of its own")
        _audio(check, audio, lv, length)
    elif name == "listen_text_choice":  # one recording may hold the dialogue and the question
        heard = ((stimulus or {}).get("audio") or {}).get("script", "")
        if mode == "quick_quiz" and "问：" not in heard:  # or a quiz prints it (§5.6)
            kind = kind._replace(prompt=TEXT)
        else:
            check.need(
                "问：" in heard, "needs its own audio, or a stimulus script that asks: 问：…"
            )
    else:
        check.need(not kind.own_audio, f"{name} needs its own audio")

    shown = shown_pinyin(name, lv)
    check.need(item["showPinyin"] == shown, f"showPinyin is {shown}")
    for field in ("hanzi", "gapPinyin", "givenWord", "image", "minChars"):
        if field in kind.prompt:
            check.need(prompt[field] is not None, f"prompt.{field} is required for {name}")
        else:
            check.need(prompt[field] is None, f"prompt.{field} is null for {name}")
    for field in ("english", "tiles"):  # absent, not null, where a type has none
        ok = (field in prompt) == (field in kind.prompt)
        check.need(
            ok,
            f"prompt.{field} is for the types that show it, not this {name}"
            if field in prompt
            else f"prompt.{field} is required for {name}",
        )
    if english := prompt.get("english"):
        check.need(not V.HAN.search(english), "prompt.english has no Chinese")
    if prompt["hanzi"]:
        check.chinese(prompt["hanzi"])
        answered = _answer_tokens(item, stimulus) if GAP in prompt["hanzi"] else None
        _tokens(check, prompt["hanzi"], prompt["tokensWithPinyin"], shown == "all", answered)
    else:
        unprinted = prompt["tokensWithPinyin"] is None
        check.need(unprinted, "prompt.tokensWithPinyin is null where no sentence is printed")
    if given := prompt["givenWord"]:
        check.need(bool(V.HAN.search(given)), f"prompt.givenWord {given!r} is Chinese")
        check.chinese(given)

    component = item["type"] == "write_component"
    written = component or kind.answers == "char"
    target = answer["targetChar"]
    _answer(check, item, kind, stimulus, lv)
    if kind.answers != "order":
        check.need(answer["correctOrder"] is None, f"no correctOrder in a {name}")
        check.need("otherOrders" not in answer, f"no otherOrders in a {name}")
    _why(check, item, mode)
    if mode == "quick_quiz":
        _cards(check, item)
    if name in WORD_TYPES:
        _word_question(check, item, stimulus, lv)
    elif mode == "quick_quiz" and not written:
        _destination(check, item)
    ok = (target is not None and len(target) == 1) if written else target is None
    check.need(ok, "answer.targetChar is the one character of a character item, else null")
    bank = (stimulus or {}).get("bank") or []
    if name in GAPPED and prompt["hanzi"]:
        _gap(check, item, bank, target)
    _review(check, item["review"], name, target if written else None)
    wanted = target if kind.answers == "char" else None
    check.need(answer["strokeDataRef"] == wanted, f"answer.strokeDataRef is {wanted}")

    pieces: list[str] = []
    if component and stimulus and stimulus["bank"]:
        pieces = [b["word"] for b in stimulus["bank"] if b.get("word")]
    explanation = item["review"]["oneLineExplanation"]
    # a character is read in its sentence, not the gap it leaves
    filled = prompt["hanzi"].replace(GAP, target) if target and prompt["hanzi"] else prompt["hanzi"]
    texts = [filled, prompt["givenWord"], explanation]
    texts += [o["word"] for o in item["options"]]
    texts += [o.get("why") for o in item["options"]]
    order = answer["correctOrder"] if kind.answers == "order" else None
    texts.append("".join(order or []))
    check.text(lv, *texts, alone=target or "", pieces=pieces)
    for text in (explanation, *(o.get("why") for o in item["options"])):
        _explanation(check, text or "")
    gids = [item["grammarId"], item["review"]["grammarId"]]
    check.grammar_ids(lv, gids)

    # docs/test-me.md §5.5 rule 3, and the file the canvas draws
    level_target = False
    if written and target:
        hand = check.chars.get(target, {}).get("handwriteLevel")
        check.need(hand is not None and hand <= lv, f"{target} is not written by HSK {lv}")
        level_target = hand == lv
        sentence = prompt["hanzi"] or ""
        # pinyin printed over the other words was read with the gap filled (_tokens)
        words = prompt["tokensWithPinyin"] or []
        read = any(t["pinyin"] and V.HAN.search(t["hanzi"]) for t in words)
        if prompt["gapPinyin"] and GAP in sentence and not read:
            at = len(V.HAN.findall(sentence.split(GAP)[0]))
            filled_in = sentence.replace(GAP, target)
            _gap_pinyin(check, filled_in, at, prompt["gapPinyin"], target)
        elif prompt["gapPinyin"] and GAP not in sentence:
            _heard(check, target, [(target, prompt["gapPinyin"])])
    if said := item["review"]["transcriptPinyin"]:
        _transcript(check, said, _texts(item, stimulus))
    # docs/test-me.md §5.5 rule 2: at least one level-N target
    if stimulus:
        texts += [(stimulus["audio"] or {}).get("script"), (stimulus["passage"] or {}).get("hanzi")]
        for b in stimulus["bank"] or []:
            if b["letter"] == answer["correctKey"]:
                tokens = b.get("tokensWithPinyin") or []
                texts.append(b.get("word") or "".join(t["hanzi"] for t in tokens))
    texts.append((audio or {}).get("script"))
    words = (w for t in texts if t for w in V.segment(t))
    level_target = level_target or any(V.word_level(w) == lv for w in words)
    level_target = level_target or any(check.grammar.get(g) == lv for g in gids if g)
    check.need(level_target, f"nothing from HSK {lv}: no word, character or grammar of the level")


def _texts(item: Any, stimulus: Any) -> list[str]:
    """What a transcript may spell: the sentence with its gap filled, with or without the right
    reply, the recordings and the passage."""
    stimulus = stimulus or {}
    correct = item["answer"]["correctKey"]
    reply = "".join(o.get("word") or "" for o in item["options"] if o["key"] == correct)
    for b in stimulus.get("bank") or []:
        if b["letter"] == correct:
            tokens = b.get("tokensWithPinyin") or []
            reply += b.get("word") or "".join(t["hanzi"] for t in tokens)
    sentence = item["prompt"]["hanzi"] or ""
    filled = sentence.replace(GAP, item["answer"]["targetChar"] or reply)
    heard = (stimulus.get("audio") or {}).get("script") or ""
    asked = (item.get("audio") or {}).get("script") or ""
    passage = (stimulus.get("passage") or {}).get("hanzi") or ""
    both = f"{heard}。{asked}" if heard and asked else ""
    replied = f"{filled}。{reply}" if filled and reply else ""
    # a transcript may leave out the question its recording asks after the dialogue
    told = [script.split("问：")[0] for script in (heard, asked) if "问：" in script]
    # a mock spells the question after its dialogue, and 问 with it ("Wèn: ")
    marked = TURN.sub("", both)
    return [t for t in (filled, replied, heard, asked, both, marked, passage, reply, *told) if t]


def _gap(check: Checker, item: Any, bank: list[Any], target: str | None) -> None:
    """One gap, and the answer printed nowhere beside it."""
    sentence, correct = item["prompt"]["hanzi"], item["answer"]["correctKey"]
    marked = sentence.count(GAP) == 1 and sentence.count("_") == len(GAP)
    check.need(marked, f"prompt.hanzi has one gap, written {GAP}")
    words = [b.get("word") for b in bank if b["letter"] == correct]
    words += [o["word"] for o in item["options"] if o["key"] == correct]
    printed = [bare(p) for p in CLAUSE.split(sentence.replace(GAP, "，"))]
    for answer in filter(None, [target, *words]):
        hidden = not any(bare(answer) in p for p in printed)
        check.need(hidden, f"prompt.hanzi prints the answer {answer}")


def _review(check: Checker, review: Any, name: str, written: str | None) -> None:
    # docs/test-me.md §5.4; docs/contracts/content.md rule 1: progress is kept by these ids
    place, word_id, char = review["destination"], review["vocabWordId"], review["targetChar"]
    if written:
        ok = place == "writing" and char == written
        check.need(ok, f"a {name} is reviewed in writing, with review.targetChar {written}")
    elif place == "writing":
        check.need(char in check.chars, f"review.targetChar {char} is the character to write")
    else:
        check.need(char is None, "review.targetChar is for the writing destination only")
    if word_id is None:
        check.need(place != "vocabulary", "destination vocabulary needs review.vocabWordId")
    else:
        check.need(word_id in check.words, f"review.vocabWordId {word_id} is no word card")


def _answer(check: Checker, item: Any, kind: Kind, stimulus: Any, lv: int) -> None:
    """Exactly one right answer, of the shape its type has."""
    options, correct = item["options"], item["answer"]["correctKey"]
    keys = [o["key"] for o in options]
    if kind.answers == "options":
        # docs/hsk-exam-format.md §12.3 rule 5: A-C at HSK 1-3
        check.need(keys == ["A", "B", "C"], "the options are A, B and C")
        check.need(correct in keys, f"no option {correct}")
    elif kind.answers == "bank":
        letters = [b["letter"] for b in (stimulus or {}).get("bank") or []]
        check.need(
            not options and correct in letters, "no options, and correctKey is a letter of its bank"
        )
    else:
        check.need(not options and correct is None, "no options and no correctKey")
    if kind.answers == "order":
        _order(check, item, lv)
    said = []
    for o in options:
        if item["type"] == "listen_pic_choice":
            picture = bool(o.get("image")) and (o["word"], o["pinyin"], o["meaning"]) == (None,) * 3
            check.need(picture, f"option {o['key']} is a picture only")
            said.append(o.get("image"))
        elif kind.shows != "word":
            shown = o[kind.shows]
            only = shown is not None and "image" not in o
            only = only and all(
                o[f] is None for f in ("word", "pinyin", "meaning") if f != kind.shows
            )
            check.need(only, f"option {o['key']} is its {kind.shows} only")
            chinese = bool(V.HAN.search(shown or ""))
            check.need(not chinese, f"option {o['key']}: its {kind.shows} is not Chinese")
            said.append(bare(shown or "").lower())
        else:
            whole = None not in (o["word"], o["pinyin"], o["meaning"]) and "image" not in o
            check.need(whole, f"option {o['key']} needs word, pinyin and meaning")
            said.append(bare(o["word"] or ""))
            if o["word"] and o["pinyin"]:
                check.need(
                    bool(V.HAN.search(o["word"])), f"option {o['key']} must be a Chinese word"
                )
                _heard(check, o["word"], o["pinyin"])
    check.need(len(said) == len(set(said)), "two options are the same")


def _why(check: Checker, item: Any, mode: str) -> None:
    """A quiz says why each wrong option is wrong; a mock shows no such thing."""
    for o in item["options"]:
        wrong = mode == "quick_quiz" and o["key"] != item["answer"]["correctKey"]
        need = "needs why" if wrong else "has no why"
        check.need(("why" in o) == wrong, f"option {o['key']} {need}")
        check.need("why" not in o or _says(o["why"]), f"the why of {o['key']} says nothing")
    correct = item["answer"]["correctKey"]
    right = next((o["word"] for o in item["options"] if o["key"] == correct), None)
    answers = {i for i, c in check.words.items() if c["word"] == right}
    alike = answers | {i for group in check.alike if answers & set(group) for i in group}
    for o in item["options"]:
        if mode != "quick_quiz" or o["key"] == correct:
            continue
        cards = {i for i, c in check.words.items() if c["word"] == o["word"]}
        check.need(not cards & alike, f"{o['word']} is a synonym of the answer")


def _cards(check: Checker, item: Any) -> None:
    """docs/test-me.md §5.6: an option that is a word of the lists has that word card's pinyin
    and meaning."""
    for o in item["options"]:
        own = [c for c in check.words.values() if c["word"] == o["word"]]
        if not own or o["meaning"] is None:
            continue
        said = [c for c in own if c["pinyin"] == o["pinyin"]]
        check.need(bool(said), f"{o['pinyin']} is not how a card reads {o['word']}")
        meant = not said or o["meaning"] in {c["gloss"] for c in said}
        check.need(meant, f"{o['meaning']} is not the meaning of {o['word']}")


def _says(text: str) -> bool:
    """It holds a letter, a character or a digit: punctuation alone says nothing."""
    return any(ch.isalnum() for ch in text)


def _destination(check: Checker, item: Any) -> None:
    """docs/test-me.md §5.4: a measure word is a word to learn, the rest go to Retest."""
    review, correct = item["review"], item["answer"]["correctKey"]
    if item["type"] == "read_gap_choice":
        check.need(item.get("skill") in ("reading", "grammar"), "a gap is reading or grammar")
    if item["type"] != "read_gap_choice" or item.get("skill") != "reading":
        check.need(review["destination"] == "retest", f"a {item['type']} goes to retest")
        return
    card = check.words.get(review["vocabWordId"])
    named = card is not None and any(
        o["key"] == correct and o["word"] == card["word"] for o in item["options"]
    )
    ok = review["destination"] == "vocabulary" and named
    check.need(ok, "a word gap goes to vocabulary and names the card of its answer")


def _order(check: Checker, item: Any, lv: int) -> None:
    """Word order: tiles, the order asked for and the other natural ones."""
    tiles, answer = item["prompt"].get("tiles", []), item["answer"]
    said = {t["hanzi"]: t["pinyin"] for t in tiles}
    check.need(len(said) == len(tiles), "two tiles are the same")
    check.need(all(_says(t) for t in said), "a tile is only punctuation")
    orders = [answer["correctOrder"] or [], *answer.get("otherOrders", [])]
    whole = all(sorted(order) == sorted(said) for order in orders)
    check.need(whole, "correctOrder and otherOrders each use every tile once")
    check.need(len(orders) == len(set(map(tuple, orders))), "an order is listed twice")
    shown = [t["hanzi"] for t in tiles]
    check.need(shown not in orders, "the tiles are shown already in a right order")
    if whole:
        _heard(check, "".join(orders[0]), [(word, said[word]) for word in orders[0]])


def _reading(word: str, pinyin: str) -> list[tuple[str, int]]:
    """A reading of word, syllable by syllable. 一 and 不 change tone with what follows, so their
    dictionary spelling and their spoken one are the same reading: both are given as the first."""
    said = [V.syl(s) for s in V.tokenize(pinyin)]
    if len(said) != len(word):
        return said
    for n, (char, (base, tone)) in enumerate(zip(word, said, strict=True)):
        own = {"一": ("yi", 1), "不": ("bu", 4)}.get(char)
        changed = {V.changed_tone(after) for after in (1, 4)}
        if own and base == own[0] and tone in {0, own[1], *changed}:
            said[n] = own
    return said


def _sounds(word: str, pinyin: str) -> list[tuple[str, int]]:
    """Syllables as they sound: of two third tones the first is said as a second."""
    said = _reading(word, pinyin)
    for n in range(len(said) - 1):
        if said[n][1] == 3 and said[n + 1][1] == 3:
            said[n] = (said[n][0], 2)
    return said


def _readings(word: str) -> set[str]:
    """Every dictionary reading of a word, without spaces."""
    found = {"".join(syllables) for syllables in V.readings_for(word) or []}
    if len(word) == 1:
        found |= V.CHARS.get(word, (0, set()))[1] | {MORE_READINGS.get(word, "")}
    return {r.lower() for r in found}


def capitals(pinyin: str) -> list[bool]:
    """Which syllables are written with a capital: a proper noun shows by it."""
    return [s[0].isupper() for s in V.tokenize(pinyin)]


def _word_question(check: Checker, item: Any, stimulus: Any, lv: int) -> None:
    """The key is the word card's own, and no other option could be it (docs/test-me.md §5.6)."""
    name, review = item["type"], item["review"]
    wid = review["vocabWordId"]
    card = check.words.get(wid)
    ok = review["destination"] == "vocabulary" and card is not None and card["level"] <= lv
    check.need(ok, f"a {name} names its word card of HSK 1-{lv} and goes to vocabulary")
    correct = item["answer"]["correctKey"]
    right = next((o for o in item["options"] if o["key"] == correct), None)
    if card is None or right is None:
        return
    word, prompt = card["word"], item["prompt"]
    others = [o for o in item["options"] if o is not right]
    same = {wid} | {i for group in check.alike if wid in group for i in group}
    if name in ("read_word_meaning", "read_meaning_word"):
        near = [check.words[i] for i in same if i in check.words]
        taken = {c["gloss"] for c in near}
        if name == "read_word_meaning":
            check.need(prompt["hanzi"] == word, f"prompt.hanzi is {word}")
            check.need(right["meaning"] == card["gloss"], f"the meaning is {card['gloss']}")
            for o in others:
                check.need(o["meaning"] not in taken, f"{o['meaning']} also means {word}")
                known = any(c["gloss"] == o["meaning"] for c in check.words.values())
                check.need(known, f"{o['meaning']} is the meaning of no word card")
        else:
            check.need(prompt.get("english") == card["gloss"], f"prompt.english is {card['gloss']}")
            check.need(right["word"] == word, f"the right word is {word}")
            words = {c["word"] for c in near}
            for o in others:
                ok = o["word"] not in words and o["pinyin"] != card["pinyin"]
                check.need(ok, f"{o['word']} could also be the answer")
                glosses = {c["gloss"] for c in check.words.values() if c["word"] == o["word"]}
                check.need(not glosses & taken, f"{o['word']} means the same as {word}")
        return
    check.need(right["pinyin"] == card["pinyin"], f"the right pinyin is {card['pinyin']}")
    if name == "read_word_pinyin":
        check.need(prompt["hanzi"] == word, f"prompt.hanzi is {word}")
    else:
        script = ((stimulus or {}).get("audio") or {}).get("script")
        check.need(script == word, f"the recording says {word}")
    readings = []
    for reading in [*_readings(word), card["pinyin"]]:
        try:
            readings.append(_reading(word, reading))
        except ValueError:
            continue  # a dictionary spelling the script cannot split
    for o in others:
        said = o["pinyin"] or ""
        try:
            sounds = _sounds(word, said)
            check.need(_reading(word, said) not in readings, f"{said} is also a reading of {word}")
            cased = capitals(said) == capitals(card["pinyin"])
            check.need(cased, f"{said} is not capitalised like {card['pinyin']}")
        except ValueError:
            check.need(False, f"{said} is not pinyin")
            continue
        if name == "listen_word_pinyin":
            own = _sounds(word, card["pinyin"])
            check.need(sounds != own, f"{said} sounds like {card['pinyin']}")


def _explanation(check: Checker, text: str) -> None:
    # docs/test-me.md §5.5 rule 5: Chinese in an explanation is followed by its pinyin
    for run in RUN.finditer(text):
        said = SAID.match(text, run.end())
        if said:
            _heard(check, run[0], said[1].replace("…", " "))
        else:
            check.need(False, f"{run[0]} has no pinyin after it")
