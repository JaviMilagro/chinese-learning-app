"""The rules of quiz and mock files that a schema cannot express; content_check.py runs them.

Contracts: docs/test-me.md §2, §3.2 and §5, docs/hsk-exam-format.md §12.3 and
docs/contracts/content.md.
"""

from __future__ import annotations

import re
from collections import Counter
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
SECTIONS = {"L": "listening", "R": "reading", "W": "writing"}
# a run of Chinese with its punctuation, and the pinyin in brackets that must follow it
RUN = re.compile(f"{V.HAN.pattern}(?:{V.HAN.pattern}|[，。！？、…：；“”])*")
SAID = re.compile(r"\s*[(（]([^()（）]*)[)）]")


def hanzi(text: str) -> str:
    return "".join(V.HAN.findall(text))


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
        check.unique("stimulus", sid)
        ok = s["level"] == lv and sid.startswith(stim_at.format(part=s["part"]))
        check.need(ok, f"{sid}: id or level")
        _stimulus(check, s, users[sid], lv, length)
    for item in doc["items"]:
        _item(check, item, stimuli, lv, length, item_at.format(part=item["part"]))


def _audio(check: Checker, where: str, audio: Any, lv: int, length: str) -> None:
    # content.md: a mock is complete or it is not shipped; docs/test-me.md §6: plays by level
    if length != "quick_quiz":
        check.need(audio["path"] is not None, f"{where}: no audio")
        plays = check.formats.get(lv, {}).get("listenPlays")
        check.need(audio["playCount"] == plays, f"{where}: playCount is {plays} at HSK {lv}")
    check.says(where, audio["path"], audio["script"])
    check.chinese(audio["script"])


def _tokens(check: Checker, where: str, text: str, tokens: Any, shown: bool) -> None:
    """The words of `text` with their pinyin, which printed text needs where pinyin is shown."""
    if tokens is None:
        check.need(not shown, f"{where}: tokensWithPinyin is needed where pinyin is shown")
        return
    said = hanzi("".join(t["hanzi"] for t in tokens))
    check.need(said == hanzi(text), f"{where}: tokensWithPinyin do not spell the text")
    for t in tokens:
        if t["pinyin"]:
            check.pinyin(t["hanzi"], t["pinyin"])
        else:
            missing = shown and bool(V.HAN.search(t["hanzi"]))
            check.need(not missing, f"{where}: no pinyin over {t['hanzi']}")


def _stimulus(check: Checker, s: Any, users: list[Any], lv: int, length: str) -> None:
    sid, kind = s["stimulusId"], s["kind"]
    check.need(bool(users), f"{sid}: no item uses this stimulus")
    holds = (
        "bank" if kind.startswith("bank_") else "passage" if kind == "reading_passage" else "audio"
    )
    for field in ("audio", "passage", "bank"):
        right = (s[field] is not None) == (field == holds)
        check.need(right, f"{sid}: a {kind} stimulus holds {holds} only")
    if s["audio"]:
        _audio(check, sid, s["audio"], lv, length)
        check.text(lv, s["audio"]["script"])
    if passage := s["passage"]:
        check.chinese(passage["hanzi"])
        check.text(lv, passage["hanzi"])
        _tokens(check, sid, passage["hanzi"], passage["tokensWithPinyin"], lv <= 2)
    if s["bank"] and users:
        _bank(check, s, users, lv, length)


def _bank(check: Checker, s: Any, users: list[Any], lv: int, length: str) -> None:
    # docs/hsk-exam-format.md §12.3: A-F with one unused; docs/test-me.md §2.2: A-D in a mini mock
    sid, kind, bank = s["stimulusId"], s["kind"], s["bank"]
    letters = [b["letter"] for b in bank]
    check.need(letters == list("ABCDEF"[: len(bank)]), f"{sid}: bank letters run A, B, C")
    sizes = {"full": (6,), "mini": (4,)}.get(length, (4, 6))
    check.need(len(bank) in sizes, f"{sid}: a {length} bank has {sizes[0]} entries")
    free = [b["letter"] for b in bank if not b["isSpare"]]
    spares = len(bank) - len(free)
    check.need(spares == 1 if length == "full" else spares >= 1, f"{sid}: {spares} spare entries")
    answers = [u["answer"]["correctKey"] for u in users]
    once = len(answers) == len(set(answers)) and set(answers) <= set(free)
    check.need(once, f"{sid}: each answer is its own letter and never the spare: {answers}")
    if length != "quick_quiz":  # a mock asks every entry but the spares
        check.need(
            len(answers) == len(free), f"{sid}: {len(answers)} items for {len(free)} letters"
        )
    component = any(u["type"] == "write_component" for u in users)
    wanted = {"bank_pictures": "image", "bank_replies": "tokensWithPinyin"}.get(kind, "word")
    seen = []
    for b in bank:
        where = f"{sid} {b['letter']}"
        has = [f for f in ("word", "image", "tokensWithPinyin") if b.get(f)]
        extra = {"tokensWithPinyin"} if wanted == "word" and not component else set()
        ok = wanted in has and set(has) <= {wanted} | extra
        check.need(ok, f"{where}: a {kind} entry is its {wanted}")
        if not ok:
            continue
        tokens = b.get("tokensWithPinyin")
        said = b.get("word") or "".join(t["hanzi"] for t in tokens or [])
        seen.append(said or b["image"])
        if component:  # docs/test-me.md §5.5: a component is no word, so no ceiling
            check.need(len(said) == 1, f"{where}: a component is one character")
        elif said:
            check.chinese(said)
            check.text(lv, said)
            _tokens(check, where, said, tokens, lv <= 2)
    check.need(len(seen) == len(set(seen)), f"{sid}: two entries are the same")


def _item(check: Checker, item: Any, stimuli: Any, lv: int, length: str, prefix: str) -> None:
    iid, kind, part = item["itemId"], TYPES[item["type"]], item["part"]
    prompt, answer, sid = item["prompt"], item["answer"], item["stimulusId"]
    mode = "quick_quiz" if length == "quick_quiz" else "mock"
    check.unique("item", iid)
    check.need(iid.startswith(prefix), f"{iid}: id must start with {prefix}")
    check.need(item["level"] == lv and item["mode"] == mode, f"{iid}: level or mode")
    # docs/test-me.md §4.1: quiz questions carry their skill
    check.need(("skill" in item) == (mode == "quick_quiz"), f"{iid}: skill is for quizzes")
    check.need(item["section"] == SECTIONS.get(part[0]), f"{iid}: {part} is not {item['section']}")
    used = part in kind.parts.get(lv, ())
    check.need(used, f"{iid}: HSK {lv} {part} has no {item['type']} questions")
    check.need(mode == "quick_quiz" or item["type"] not in QUIZ_ONLY, f"{iid}: not an exam type")
    # docs/test-me.md §3.1 and §5.2
    if chip := item.get("examChip"):
        label = f"HSK {lv} · {item['section'].title()} {part[1]}"
        check.need(mode == "quick_quiz" and chip == label, f"{iid}: examChip is {label}, in a quiz")

    stimulus = stimuli.get(sid)
    if kind.stimuli:
        ok = stimulus is not None and stimulus["kind"] in kind.stimuli
        check.need(ok, f"{iid}: needs a stimulus of kind {' or '.join(kind.stimuli)}")
    else:
        check.need(sid is None, f"{iid}: {item['type']} has no stimulus")
    if stimulus:
        same = (stimulus["section"], stimulus["part"]) == (item["section"], part)
        check.need(same, f"{iid}: its stimulus is of another part")
    audio = item.get("audio")
    check.need((audio is not None) == kind.own_audio, f"{iid}: own audio is for {item['type']}")
    if audio:
        _audio(check, iid, audio, lv, length)

    # docs/test-me.md §2.1 and docs/hsk-exam-format.md §12.3 rule 3
    if lv <= 2:
        shown = "none" if kind.pictures else "all"
    else:
        shown = "gap_only" if item["type"] == "write_char_pinyin" else "none"
    check.need(item["showPinyin"] == shown, f"{iid}: showPinyin is {shown}")
    for field in ("hanzi", "gapPinyin", "givenWord", "image", "minChars"):
        right = (prompt[field] is not None) == (field in kind.prompt)
        check.need(right, f"{iid}: prompt.{field} of a {item['type']}")
    if prompt["hanzi"]:
        check.chinese(prompt["hanzi"])
        _tokens(check, iid, prompt["hanzi"], prompt["tokensWithPinyin"], shown == "all")

    component = item["type"] == "write_component"
    written = component or kind.answers == "char"
    target = answer["targetChar"]
    _answer(check, item, kind, stimulus, lv)
    ok = (target is not None and len(target) == 1) if written else target is None
    check.need(ok, f"{iid}: targetChar is the one character of a character item")
    wanted = target if kind.answers == "char" else None
    check.need(answer["strokeDataRef"] == wanted, f"{iid}: strokeDataRef is {wanted}")
    check.need(answer["correctOrder"] is None, f"{iid}: no correctOrder in a {item['type']}")

    pieces: list[str] = []
    if component and stimulus and stimulus["bank"]:
        pieces = [b["word"] for b in stimulus["bank"] if b.get("word")]
    explanation = item["review"]["oneLineExplanation"]
    texts = [prompt["hanzi"], prompt["givenWord"], explanation]
    texts += [o["word"] for o in item["options"]]
    check.text(lv, *texts, alone=target or "", pieces=pieces)
    _explanation(check, explanation or "")
    gids = [item["grammarId"], item["review"]["grammarId"]]
    check.grammar_ids(lv, gids)

    # docs/test-me.md §5.5 rule 3, and the file the canvas draws
    level_target = False
    if written and target:
        hand = check.chars.get(target, {}).get("handwriteLevel")
        check.need(hand is not None and hand <= lv, f"{iid}: {target} is not written by HSK {lv}")
        level_target = hand == lv
        if prompt["gapPinyin"]:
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
    check.need(level_target, f"{iid}: nothing from HSK {lv}")


def _answer(check: Checker, item: Any, kind: Kind, stimulus: Any, lv: int) -> None:
    """Exactly one right answer, of the shape its type has."""
    iid, options, correct = item["itemId"], item["options"], item["answer"]["correctKey"]
    keys = [o["key"] for o in options]
    if kind.answers == "options":
        # docs/hsk-exam-format.md §12.3 rule 5: A-C at HSK 1-3
        check.need(keys == ["A", "B", "C"], f"{iid}: the options are A, B and C")
        check.need(correct in keys, f"{iid}: no option {correct}")
    elif kind.answers == "bank":
        letters = [b["letter"] for b in (stimulus or {}).get("bank") or []]
        check.need(not options and correct in letters, f"{iid}: answered by a letter of its bank")
    else:
        check.need(not options and correct is None, f"{iid}: no options and no correctKey")
    said = []
    for o in options:
        if item["type"] == "listen_pic_choice":
            picture = bool(o.get("image")) and (o["word"], o["pinyin"], o["meaning"]) == (None,) * 3
            check.need(picture, f"{iid}: option {o['key']} is a picture only")
            said.append(o.get("image"))
        else:
            whole = None not in (o["word"], o["pinyin"], o["meaning"]) and "image" not in o
            check.need(whole, f"{iid}: option {o['key']} needs word, pinyin and meaning")
            said.append(o["word"])
            if o["word"] and o["pinyin"]:
                check.chinese(o["word"])
                check.pinyin(o["word"], o["pinyin"])
    check.need(len(said) == len(set(said)), f"{iid}: two options are the same")


def _explanation(check: Checker, text: str) -> None:
    # docs/test-me.md §5.5 rule 5: Chinese in an explanation is followed by its pinyin
    for run in RUN.finditer(text):
        said = SAID.match(text, run.end())
        if said:
            check.pinyin(hanzi(run[0]), said[1].replace("…", " "))
        else:
            check.need(False, f"{run[0]} has no pinyin after it")
