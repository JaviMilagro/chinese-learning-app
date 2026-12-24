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
    answers: str = "options"  # options (A-C), bank (a letter) or char (written)
    own_audio: bool = False  # the item has a recording of its own
    pictures: bool = False  # nothing printed to read, so never pinyin


TEXT = ("hanzi",)
SPOKEN = ("audio_sentence", "audio_dialogue", "audio_monologue")
# HSK 1-3. A type or level is refused until its rules are written here.
TYPES = {
    "listen_pic_choice": Kind({1: ("L1",), 2: ("L1",)}, ("audio_sentence",), pictures=True),
    "listen_pic_match": Kind({1: ("L3",), 2: ("L2",), 3: ("L1",)}, ("bank_pictures",),
                             answers="bank", own_audio=True, pictures=True),
    "listen_q_reply": Kind({1: ("L2",)}, ("audio_sentence",)),
    "listen_text_choice": Kind({1: ("L4",), 2: ("L3",), 3: ("L2", "L3")}, SPOKEN, own_audio=True),
    "read_pic_match": Kind({1: ("R1",), 2: ("R1",)}, ("bank_pictures",), TEXT, "bank"),
    "read_reply_match": Kind({1: ("R2",), 2: ("R3",), 3: ("R1",)}, ("bank_replies",), TEXT, "bank"),
    "read_word_bank": Kind({1: ("R3",), 2: ("R2",), 3: ("R2",)}, ("bank_words",), TEXT, "bank"),
    "read_star_mcq": Kind({1: ("R4",), 2: ("R4",), 3: ("R3",)}, ("reading_passage",), TEXT),
    "read_connector_gap": Kind({3: ("R2",)}, prompt=TEXT),  # Quick Quiz only
    "write_component": Kind({2: ("W1",)}, ("bank_words",), ("image", "gapPinyin"), "bank"),
    "write_char_pinyin": Kind({2: ("W2",), 3: ("W1",)}, prompt=("hanzi", "gapPinyin"),
                              answers="char"),
    "write_photo_sentence": Kind({3: ("W2",)}, prompt=("image", "givenWord"), answers="none"),
}  # fmt: skip
QUIZ_ONLY = {"read_connector_gap"}
# the types whose sentence has a gap, and the one way it is written (docs/test-me.md §5.2)
GAPPED = {"write_char_pinyin", "read_word_bank", "read_connector_gap"}
GAP = "____"
# docs/test-me.md §4.1: the Quick Quiz skills offered at each level
SKILLS = {
    1: ("reading", "pinyin", "grammar", "listening"),
    2: ("reading", "pinyin", "grammar", "listening"),
    3: ("reading", "grammar", "listening", "chars"),
}
SECTIONS = {"L": "listening", "R": "reading", "W": "writing"}
# a run of Chinese with its punctuation, and the pinyin in brackets that must follow it
RUN = re.compile(f"{V.HAN.pattern}(?:{V.HAN.pattern}|[，。！？、…：；“”])*")
SAID = re.compile(r"\s*[(（]([^()（）]*)[)）]")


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


def _question(item: Any, stimulus: Any) -> str:
    """What the learner is asked, whichever answer is keyed. A bank is asked by its prompts."""
    stimulus = stimulus or {}
    prompt = item["prompt"]
    scripts = [
        (source or {}).get("script", "") for source in (stimulus.get("audio"), item.get("audio"))
    ]
    passage = (stimulus.get("passage") or {}).get("hanzi", "")
    printed = [bare(t or "") for t in (prompt["hanzi"], prompt["givenWord"], passage, *scripts)]
    options = sorted(bare(o.get("word") or "") or o.get("image") or "" for o in item["options"])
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
        check.need(audio["path"] is not None, "no audio: a mock is recorded before it ships")
        plays = check.formats.get(lv, {}).get("listenPlays")
        check.need(audio["playCount"] == plays, f"playCount is {plays} at HSK {lv}")
    check.says("audio", audio["path"], audio["script"])
    check.chinese(audio["script"])
    check.text(lv, audio["script"])
    # the exam's own instruction: Chinese, at any level
    if intro := audio["introScript"]:
        check.need(bool(V.HAN.search(intro)), f"introScript {intro!r} is in Chinese")
        check.chinese(intro)


def _tokens(check: Checker, text: str, tokens: Any, shown: bool) -> None:
    """The words of `text` with their pinyin, which printed text needs where pinyin is shown.
    The pinyin is read as one sentence, so that a tone change follows the next word."""
    if tokens is None:
        check.need(not shown, "tokensWithPinyin is needed where pinyin is shown")
        return
    spelt = "".join(t["hanzi"] for t in tokens)
    check.need(bare(spelt) == bare(text), f"tokensWithPinyin do not spell the text: {text}")
    chinese = [t for t in tokens if V.HAN.search(t["hanzi"])]
    said = [t["pinyin"] for t in chinese if t["pinyin"]]
    missing = [t["hanzi"] for t in chinese if not t["pinyin"]]
    if shown or said:
        for word in missing:
            check.need(False, f"no pinyin over {word}")
    if said and not missing:
        check.pinyin("".join(t["hanzi"] for t in chinese), " ".join(said))


def _gap_pinyin(check: Checker, sentence: str, at: int, said: str) -> None:
    """The pinyin over a gap, by the rule for a whole sentence: the other characters take their
    dictionary readings, and only the word that holds hanzi number `at` is reported."""
    words = V.segment(sentence)
    readings = [
        V.readings_for(w) or [[r] for r in V.CHARS.get(w, (0, set()))[1]] or [["a"] * len(w)]
        for w in words
    ]
    ends = itertools.accumulate(map(len, words))
    n = next(i for i, end in enumerate(ends) if at < end)
    errors: list[str] = []
    for option in readings[n]:
        heard = [s for m, r in enumerate(readings) for s in (option if m == n else r[0])]
        heard[at] = said
        card = {"exBefore": sentence, "word": "", "exAfter": "", "exPinyin": " ".join(heard)}
        errors = []
        V.check_pinyin(card, errors, [], only=at)
        if not errors:
            return
    check.need(False, f"prompt.gapPinyin {said} is not read so in {sentence}: {errors[0]}")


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
    else:
        check.need(skill is None, "a mock item has no skill: it is for quizzes")
    section = SECTIONS.get(part[0])
    check.need(item["section"] == section, f"section of {part} is {section}")
    used = part in kind.parts.get(lv, ())
    check.need(used, f"HSK {lv} {part} has no {name} questions")
    check.need(mode == "quick_quiz" or name not in QUIZ_ONLY, f"{name} is not an exam type")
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
        check.need("问：" in heard, "needs its own audio, or a stimulus script that asks: 问：…")
    else:
        check.need(not kind.own_audio, f"{name} needs its own audio")

    # docs/test-me.md §2.1 and docs/hsk-exam-format.md §12.3 rule 3
    if lv <= 2:
        shown = "none" if kind.pictures else "all"
    else:
        shown = "gap_only" if name == "write_char_pinyin" else "none"
    check.need(item["showPinyin"] == shown, f"showPinyin is {shown}")
    for field in ("hanzi", "gapPinyin", "givenWord", "image", "minChars"):
        if field in kind.prompt:
            check.need(prompt[field] is not None, f"prompt.{field} is required for {name}")
        else:
            check.need(prompt[field] is None, f"prompt.{field} is null for {name}")
    if prompt["hanzi"]:
        check.chinese(prompt["hanzi"])
        _tokens(check, prompt["hanzi"], prompt["tokensWithPinyin"], shown == "all")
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
    ok = (target is not None and len(target) == 1) if written else target is None
    check.need(ok, "answer.targetChar is the one character of a character item, else null")
    bank = (stimulus or {}).get("bank") or []
    if name in GAPPED and prompt["hanzi"]:
        _gap(check, item, bank, target)
    _review(check, item["review"], name, target if written else None)
    wanted = target if kind.answers == "char" else None
    check.need(answer["strokeDataRef"] == wanted, f"answer.strokeDataRef is {wanted}")
    check.need(answer["correctOrder"] is None, f"no correctOrder in a {name}")

    pieces: list[str] = []
    if component and stimulus and stimulus["bank"]:
        pieces = [b["word"] for b in stimulus["bank"] if b.get("word")]
    explanation = item["review"]["oneLineExplanation"]
    # a character is read in its sentence, not the gap it leaves
    filled = prompt["hanzi"].replace(GAP, target) if target and prompt["hanzi"] else prompt["hanzi"]
    texts = [filled, prompt["givenWord"], explanation]
    texts += [o["word"] for o in item["options"]]
    check.text(lv, *texts, alone=target or "", pieces=pieces)
    _explanation(check, explanation or "")
    gids = [item["grammarId"], item["review"]["grammarId"]]
    check.grammar_ids(lv, gids)

    # docs/test-me.md §5.5 rule 3, and the file the canvas draws
    level_target = False
    if written and target:
        hand = check.chars.get(target, {}).get("handwriteLevel")
        check.need(hand is not None and hand <= lv, f"{target} is not written by HSK {lv}")
        level_target = hand == lv
        sentence = prompt["hanzi"] or ""
        if prompt["gapPinyin"] and GAP in sentence:
            at = len(V.HAN.findall(sentence.split(GAP)[0]))
            _gap_pinyin(check, sentence.replace(GAP, target), at, prompt["gapPinyin"])
        elif prompt["gapPinyin"]:
            check.pinyin(target, prompt["gapPinyin"])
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


def _gap(check: Checker, item: Any, bank: list[Any], target: str | None) -> None:
    """One gap, and the answer printed nowhere beside it."""
    sentence, correct = item["prompt"]["hanzi"], item["answer"]["correctKey"]
    marked = sentence.count(GAP) == 1 and sentence.count("_") == len(GAP)
    check.need(marked, f"prompt.hanzi has one gap, written {GAP}")
    words = [b.get("word") for b in bank if b["letter"] == correct]
    words += [o["word"] for o in item["options"] if o["key"] == correct]
    for answer in filter(None, [target, *words]):
        check.need(bare(answer) not in bare(sentence), f"prompt.hanzi prints the answer {answer}")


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
    said = []
    for o in options:
        if item["type"] == "listen_pic_choice":
            picture = bool(o.get("image")) and (o["word"], o["pinyin"], o["meaning"]) == (None,) * 3
            check.need(picture, f"option {o['key']} is a picture only")
            said.append(o.get("image"))
        else:
            whole = None not in (o["word"], o["pinyin"], o["meaning"]) and "image" not in o
            check.need(whole, f"option {o['key']} needs word, pinyin and meaning")
            said.append(bare(o["word"] or ""))
            if o["word"] and o["pinyin"]:
                check.need(bool(V.HAN.search(o["word"])), f"option {o['key']} is a Chinese word")
                check.pinyin(o["word"], o["pinyin"])
    check.need(len(said) == len(set(said)), "two options are the same")


def _explanation(check: Checker, text: str) -> None:
    # docs/test-me.md §5.5 rule 5: Chinese in an explanation is followed by its pinyin
    for run in RUN.finditer(text):
        said = SAID.match(text, run.end())
        if said:
            check.pinyin(hanzi(run[0]), said[1].replace("…", " "))
        else:
            check.need(False, f"{run[0]} has no pinyin after it")
