"""The rules of a whole mock paper, beyond those of each item (items_check.py).

content_check.py runs them over data/content/exams/ and data/drafts/exams/, once every file has
passed its own checks. Docs: docs/test-me.md §2, §5 and §6, docs/contracts/content.md.
"""

from __future__ import annotations

import json
import re
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

import items_check as I
import vocab_check as V

# who reads a line, in audio.voices: 男： and 女： are not spoken, 问： is the announcer's
VOICES = {"女": "yun", "男": "zen", "问": "nostos"}
MARK = re.compile(r"([男女问])：")
# a shorter sentence (好的, 没关系) may come back without being the same question
SENTENCE = 6
END = re.compile(r"[。！？!?]|[男女]：")
NUMERALS = set("一二三四五六七八九十百")
# in running pinyin, a number above ten or 们 written apart from the rest of its word
SPLIT = re.compile(
    r"\b(?:(?:èr|sān|sì|wǔ|liù|qī|bā|jiǔ) shí|shí (?:yī|èr|sān|sì|wǔ|liù|qī|bā|jiǔ))\b| men\b",
    re.IGNORECASE,
)
# a dialogue is a man and a woman, as in every official paper of HSK 1 to 3. The example paper
# of the tests reuses recordings of one voice.
ONE_VOICE = {f"hsk2-mini-99/L2/{n}" for n in (1, 2, 3)}
# in review.transcriptPinyin, what comes before the pinyin of the item's own spoken question
ASKED = "Wèn: "
# the types with nothing Chinese to hear or read, so nothing to give in pinyin afterwards
NO_TRANSCRIPT = {"write_component", "write_photo_sentence"}


def _speakers(name: str, script: str, voices: list[str], dialogue: bool) -> str | None:
    """What is wrong with who speaks: a dialogue marks every line of a man and a woman, and
    voices lists each speaker's in the order of their first line."""
    if re.search(r"[男女问]:", script):
        return "a speaker mark takes the full-width colon：, not :"
    marks = MARK.findall(script)
    turns = [m for m in marks if m != "问"]
    if dialogue or turns:
        if len(turns) < 2 or not MARK.match(script):
            return "a dialogue marks every line with 男： or 女：, two lines or more"
        if set(turns) != {"男", "女"} and name not in ONE_VOICE:
            return "a dialogue is between a man and a woman: 男： and 女："
        allowed = [list(dict.fromkeys(VOICES[m] for m in marks))]
    elif script.startswith("问："):
        allowed = [["nostos"]]
    elif marks:  # a statement and its question in one recording
        allowed = [["yun", "nostos"], ["zen", "nostos"]]
    else:
        allowed = [["yun"], ["zen"]]
    if voices in allowed:
        return None
    return f"voices is {' or '.join(map(str, allowed))} for this script"


def _recordings(doc: Any) -> Iterator[str]:
    """What is wrong with the scripts of a paper."""
    asked = set()  # the recordings that hold their question themselves
    for s in doc["stimuli"]:
        if audio := s["audio"]:
            sid = s["stimulusId"]
            if "问：" in audio["script"]:
                asked.add(sid)
            dialogue = s["kind"] == "audio_dialogue"
            if wrong := _speakers(sid, audio["script"], audio["voices"], dialogue):
                yield f"{sid}: {wrong}"
    for item in doc["items"]:
        if not (audio := item.get("audio")):
            continue
        iid, script = item["itemId"], audio["script"]
        if item["type"] == "listen_text_choice":
            if not script.startswith("问："):
                yield f"{iid}: a spoken question starts with 问："
            if item["stimulusId"] in asked:
                yield f"{iid}: the question is in the recording and on the item: it plays twice"
        if wrong := _speakers(iid, script, audio["voices"], item["type"] == "listen_pic_match"):
            yield f"{iid}: {wrong}"


def _questions(doc: Any) -> Iterator[str]:
    """The results show a spoken question under its own recording: its pinyin comes last, after
    "Wèn: ", where the app splits the transcript."""
    for item in doc["items"]:
        script = (item.get("audio") or {}).get("script", "")
        if not script.startswith("问："):
            continue
        before, mark, after = (item["review"]["transcriptPinyin"] or "").partition(ASKED)
        if not (before and mark):
            yield f'{item["itemId"]}: transcriptPinyin ends with "Wèn: " and the spoken question'
        elif I._plain(script, mark + after)[0]:
            yield f"{item['itemId']}: {mark + after!r} does not spell {script}"


def _pictures(doc: Any) -> Iterator[tuple[str, list[Any]]]:
    """Each thing that may hold pictures, with its entries: they are told apart together."""
    for s in doc["stimuli"]:
        yield s["stimulusId"], s["bank"] or []
    for item in doc["items"]:
        yield item["itemId"], item["options"]
        yield item["itemId"], [item["prompt"]]


def _token_lists(node: Any) -> Iterator[list[Any]]:
    if isinstance(node, dict):
        if node.get("tokensWithPinyin"):
            yield node["tokensWithPinyin"]
        for value in node.values():
            yield from _token_lists(value)
    elif isinstance(node, list):
        for value in node:
            yield from _token_lists(value)


def _running(doc: Any) -> Iterator[str]:
    """The pinyin of options and transcripts."""
    for item in doc["items"]:
        yield from filter(None, (o.get("pinyin") for o in item["options"]))
        yield item["review"]["transcriptPinyin"] or ""


def _spacing(doc: Any) -> Iterator[str]:
    """Pinyin is spaced as in the word cards: shí'èr and xuéshēngmen are one word each."""
    for said in _running(doc):
        if found := SPLIT.search(said):
            yield f"{found[0].strip()!r} is written apart in {said!r}"
    for tokens in _token_lists(doc):
        words = [t["hanzi"] for t in tokens]
        for before, word in zip(["", *words], words, strict=False):
            if word == "们":
                yield f"{before}们 is one token"
            number = before + word
            if before and set(number) <= NUMERALS and set(number) & {"十", "百"}:
                yield f"{number} is one number: one token"


def _spares(doc: Any) -> str | None:
    """A learner must not know which letter to leave out before reading."""
    places = [
        "".join(e["letter"] for e in s["bank"] if e["isSpare"]) for s in doc["stimuli"] if s["bank"]
    ]
    if len(places) > 1 and len(set(places)) == 1:
        return f"every bank leaves {', '.join(places[0])} unused: move the spare in some of them"
    return None


def _keys(doc: Any) -> dict[str, str]:
    """The right letters of each part, in the order of the items."""
    keys: dict[str, str] = {}
    for item in doc["items"]:
        keys[item["part"]] = keys.get(item["part"], "") + (item["answer"]["correctKey"] or "")
    return keys


def _pattern(keys: str) -> str | None:
    """A stretch a learner could continue without reading: AAAA, ABABA or ABCAB."""
    for period, length in ((1, 4), (2, 5), (3, 5)):
        for start in range(len(keys) - length + 1):
            stretch = keys[start : start + length]
            if stretch[period:] == stretch[:-period]:
                return stretch
    return None


def paper(doc: Any, sections: list[Any]) -> list[str]:
    """What is wrong with one paper; `sections` are those of exam-formats.json for its length."""
    errors: list[str] = []
    order = [p["id"] for s in sections for p in s["parts"]]
    items = doc["items"]  # the app plays and shows them in the order of the file
    part = 0
    for number, item in enumerate(items, 1):
        here = order.index(item["part"]) if item["part"] in order else part
        if item["itemNumber"] != number or here < part:
            rule = "items stand in the exam's order of parts, itemNumber 1, 2, 3 down the file"
            errors.append(f"{item['itemId']}: {rule}")
            break
        part = here
    for s in doc["stimuli"]:
        sid = s["stimulusId"]
        used = [i["itemNumber"] for i in items if i["stimulusId"] == sid]
        if used and used != list(range(used[0], used[0] + len(used))):
            errors.append(f"{sid}: the items of one stimulus are next to each other")
        if s["audio"] and len(used) > 1:  # HSK 1-3: the app would play it again for each
            errors.append(f"{sid}: one question on a listening recording")
        if s["mediaAssets"]:
            errors.append(f"{sid}: mediaAssets is empty: a picture belongs to an entry, with alt")
    for item in items:
        iid, review = item["itemId"], item["review"]
        if item["type"] != "write_photo_sentence" and not review["oneLineExplanation"]:
            errors.append(f"{iid}: the results explain the answer: review.oneLineExplanation")
        if item["type"] not in NO_TRANSCRIPT and not review["transcriptPinyin"]:
            errors.append(f"{iid}: the results show the pinyin: review.transcriptPinyin")
    errors += _recordings(doc)
    errors += _questions(doc)
    errors += sorted(set(_spacing(doc)))
    if wrong := _spares(doc):
        errors.append(wrong)
    for name, keys in _keys(doc).items():
        if found := _pattern(keys):
            errors.append(f"{name}: the right letters run in a pattern: {found}")
    for name, entries in _pictures(doc):
        alts = []
        for entry in entries:
            image, alt = entry.get("image"), entry.get("alt")
            if bool(image) != bool(alt):
                errors.append(f"{name}: a picture has an alt, and only a picture")
            elif alt:
                alts.append(alt)
                second = re.search(r"[.!?]\s", alt)
                if V.HAN.search(alt) or second or len(alt.split()) < 3 or not alt.endswith("."):
                    errors.append(f"{name}: alt is one English sentence, no Chinese: {alt!r}")
        if len(alts) != len(set(alts)):
            errors.append(f"{name}: two pictures have the same alt")
    return errors


def _filled(item: Any, stimulus: Any) -> str:
    """The printed sentence of an item, its gap filled with the right answer."""
    key = item["answer"]["correctKey"]
    words = [o.get("word") for o in item["options"] if o["key"] == key]
    words += [b.get("word") for b in stimulus.get("bank") or [] if b["letter"] == key]
    answer = item["answer"]["targetChar"] or next(filter(None, words), "")
    return str(item["prompt"]["hanzi"] or "").replace(I.GAP, answer)


def _texts(doc: Any) -> Iterator[str | None]:
    """Everything a learner hears or reads. The question of a passage comes back in any exam."""
    stimuli = {s["stimulusId"]: s for s in doc["stimuli"]}
    for s in stimuli.values():
        yield (s["audio"] or {}).get("script")
        yield (s["passage"] or {}).get("hanzi")
        for entry in s["bank"] or []:
            yield "".join(t["hanzi"] for t in entry.get("tokensWithPinyin") or [])
    for item in doc["items"]:
        yield (item.get("audio") or {}).get("script")
        yield from (o.get("word") for o in item["options"])
        if item["type"] != "read_star_mcq":
            yield _filled(item, stimuli.get(item["stimulusId"]) or {})
        yield "".join(item["answer"]["correctOrder"] or [])


def _sentences(doc: Any) -> Iterator[str]:
    """The sentences a learner could remember a question by, as their Chinese characters. The
    spoken question after 问： comes back all the time and is left out."""
    for text in _texts(doc):
        yield from _long((text or "").split("问：")[0])


def _long(text: str) -> Iterator[str]:
    """The sentences of a text that are long enough to be remembered."""
    for sentence in END.split(text):
        said = "".join(V.HAN.findall(sentence))
        if len(said) >= SENTENCE:
            yield said


def clip_repeats(
    content: Path,
    drafts: Path,
    released: Shaped,
    drafted: Shaped,
    exam: Shaped | None = None,
    quiz: Shaped | None = None,
) -> list[str]:
    """A listening clip, released or draft, says no sentence that another clip, a quiz or a
    paper says, and none twice. The spoken questions come back all the time and are left out."""
    others = _read(content / "quiz", content, quiz) | _read(content / "exams", content, exam)
    others |= _read(drafts / "exams", drafts, exam)
    seen = {said: name for name, doc in others.items() for said in _sentences(doc)}
    errors = []
    for root, shaped in ((content, released), (drafts, drafted)):
        folder = "listening" if root == content else "drafts"
        for doc in _read(root / "listening", root, shaped).values():
            for clip in doc:
                name, own = f"{folder}/{clip['id']}", set[str]()
                for line in clip["lines"]:
                    for said in _long(line["zh"]):
                        if said in own:
                            errors.append(f"{name}: {said} comes twice in this clip")
                        elif said in seen:
                            errors.append(f"{name}: {said} is in {seen[said]} already")
                        own.add(said)
                        seen.setdefault(said, clip["id"])
    return errors


def _alike(papers: dict[str, Any]) -> Iterator[str]:
    """Two papers of one level and length do not share the letters of a part, nor the unused
    ones: whoever took one would know them in the other."""
    seen: dict[tuple[Any, ...], str] = {}
    for name, doc in papers.items():
        letters = {part: keys for part, keys in _keys(doc).items() if len(keys) > 3}
        banks = [s["bank"] for s in doc["stimuli"] if s["bank"]]
        spares = "".join(e["letter"] for bank in banks for e in bank if e["isSpare"])
        if len(spares) > 1:
            letters["unused letters"] = spares
        for part, keys in letters.items():
            first = seen.setdefault((doc["level"], doc["length"], part, keys), name)
            if first != name:
                yield f"{name}: {part} has the letters {keys}, as in {first}"


def repeats(papers: dict[str, Any], quizzes: dict[str, Any]) -> list[str]:
    """No sentence, picture or description of one comes twice in a paper or in two, nor a
    quiz's sentence."""
    errors: list[str] = []
    seen = {said: name for name, doc in quizzes.items() for said in _sentences(doc)}
    shown: dict[str, str] = {}
    described: dict[str, str] = {}
    for name, doc in papers.items():
        for said in _sentences(doc):
            if said not in seen:
                seen[said] = name
            elif seen[said] == name:
                errors.append(f"{name}: {said} comes twice in this paper")
            else:
                errors.append(f"{name}: {said} is in {seen[said]} already")
        # the incomplete characters of Writing 1 are all described alike, on purpose
        unnamed = {i["itemId"] for i in doc["items"] if i["type"] == "write_component"}
        for holder, entries in _pictures(doc):
            if holder in unnamed:
                entries = [{"image": e.get("image")} for e in entries]
            for alt in filter(None, (e.get("alt") for e in entries)):
                if alt in described:
                    errors.append(f"{name}: {alt!r} describes a picture of {described[alt]} too")
                described.setdefault(alt, name)
            for image in filter(None, (e.get("image") for e in entries)):
                if image not in shown:
                    shown[image] = name
                elif shown[image] == name:
                    errors.append(f"{name}: {image} comes twice in this paper")
                else:
                    errors.append(f"{name}: {image} is shown in {shown[image]} already")
    return errors


Shaped = Callable[[Any], bool]


def _read(folder: Path, root: Path, shaped: Shaped | None) -> dict[str, Any]:
    """The files that can be read and have their shape: content_check.py reports the others."""
    docs = {}
    for p in sorted(folder.glob("*.json")):
        try:
            doc = json.loads(p.read_text(encoding="utf-8"))
        except ValueError:
            continue
        if shaped is None or shaped(doc):
            docs[p.relative_to(root).as_posix()] = doc
    return docs


def check(
    content: Path, drafts: Path, exam: Shaped | None = None, quiz: Shaped | None = None
) -> list[str]:
    """Every paper of data/content/ and data/drafts/, alone and against the others."""
    papers = _read(content / "exams", content, exam)
    found = _read(drafts / "exams", drafts, exam)
    papers |= {f"drafts/{n}": d for n, d in found.items()}
    if not papers:
        return []
    formats = json.loads((content / "exam-formats.json").read_text(encoding="utf-8"))["levels"]
    errors = []
    for name, doc in papers.items():
        key = "sections" if doc["length"] == "full" else "miniSections"
        sections = next((f[key] for f in formats if f["level"] == doc["level"]), None)
        if sections is None:
            what = f"{doc['length']} paper of level {doc['level']}"
            errors.append(f"{name}: exam-formats.json has no {what}")
            continue
        errors += [f"{name}: {e}" for e in paper(doc, sections)]
    errors += _alike(papers)
    return errors + repeats(papers, _read(content / "quiz", content, quiz))
