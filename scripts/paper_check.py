"""The rules of a whole mock paper, beyond those of each item (items_check.py).

content_check.py runs them over data/content/exams/ and data/drafts/exams/, once every file has
passed its own checks. Docs: docs/test-me.md §2, §5 and §6, docs/contracts/content.md.
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import vocab_check as V

# who reads a line, in audio.voices: 男： and 女： are not spoken, 问： is the announcer's
VOICES = {"女": "yun", "男": "zen", "问": "nostos"}
MARK = re.compile(r"([男女问])：")
# a shorter run of Chinese (你好, 不客气) may come back without being the same question
SENTENCE = 4
# the types with nothing Chinese to hear or read, so nothing to give in pinyin afterwards
NO_TRANSCRIPT = {"write_component", "write_photo_sentence"}


def _audios(doc: Any) -> Iterator[tuple[str, Any]]:
    for s in doc["stimuli"]:
        if s["audio"]:
            yield s["stimulusId"], s["audio"]
    for item in doc["items"]:
        if item.get("audio"):
            yield item["itemId"], item["audio"]


def _speakers(script: str, voices: list[str]) -> str | None:
    """What is wrong with who speaks: a dialogue marks every line, and voices lists each
    speaker's in the order of their first line."""
    marks = MARK.findall(script)
    if {"男", "女"} & set(marks):
        if not MARK.match(script):
            return "a dialogue marks every line with 男： or 女："
        wanted = list(dict.fromkeys(VOICES[m] for m in marks))
    elif script.startswith("问："):
        wanted = [VOICES["问"]]
    elif not marks:
        wanted = voices if voices in (["yun"], ["zen"]) else ["yun"]
    else:  # a statement and its question in one recording
        return None
    return None if voices == wanted else f"voices is {wanted} for this script"


def _pictures(doc: Any) -> Iterator[tuple[str, list[Any]]]:
    """Each thing that may hold pictures, with its entries: they are told apart together."""
    for s in doc["stimuli"]:
        yield s["stimulusId"], s["bank"] or []
    for item in doc["items"]:
        yield item["itemId"], item["options"]
        yield item["itemId"], [item["prompt"]]


def paper(doc: Any, sections: list[Any]) -> list[str]:
    """What is wrong with one paper; `sections` are those of exam-formats.json for its length."""
    errors: list[str] = []
    order = [p["id"] for s in sections for p in s["parts"]]
    items = doc["items"]  # the app plays and shows them in the order of the file
    numbers = [i["itemNumber"] for i in items]
    parts = [order.index(i["part"]) for i in items if i["part"] in order]
    if numbers != list(range(1, len(items) + 1)) or parts != sorted(parts):
        errors.append("items stand in the exam's order of parts, itemNumber 1, 2, 3 down the file")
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
    for name, audio in _audios(doc):
        if wrong := _speakers(audio["script"], audio["voices"]):
            errors.append(f"{name}: {wrong}")
    for name, entries in _pictures(doc):
        alts = []
        for entry in entries:
            image, alt = entry.get("image"), entry.get("alt")
            if bool(image) != bool(alt):
                errors.append(f"{name}: a picture has an alt, and only a picture")
            elif alt:
                alts.append(alt)
                if V.HAN.search(alt) or len(alt.split()) < 3 or not alt.endswith("."):
                    errors.append(f"{name}: alt is one English sentence, no Chinese: {alt!r}")
        if len(alts) != len(set(alts)):
            errors.append(f"{name}: two pictures have the same alt")
    return errors


def _sentences(doc: Any) -> Iterator[str]:
    """The Chinese a learner could remember a question by. A spoken question alone and the
    question of a passage come back in any exam, so they are not counted."""
    texts = []
    for s in doc["stimuli"]:
        texts.append((s["audio"] or {}).get("script"))
        texts.append((s["passage"] or {}).get("hanzi"))
    for item in doc["items"]:
        if item["type"] == "listen_pic_match":
            texts.append((item.get("audio") or {}).get("script"))
        if item["type"] != "read_star_mcq":
            texts.append(item["prompt"]["hanzi"])
        texts.append("".join(item["answer"]["correctOrder"] or []))
    for text in texts:
        said = "".join(V.HAN.findall(MARK.sub("", text or "")))
        if len(said) >= SENTENCE:
            yield said


def repeats(papers: dict[str, Any], quizzes: dict[str, Any]) -> list[str]:
    """A paper shares no sentence with another paper or a quiz, and no picture with a paper."""
    errors: list[str] = []
    seen = {said: name for name, doc in quizzes.items() for said in _sentences(doc)}
    shown: dict[str, str] = {}
    for name, doc in papers.items():
        for said in _sentences(doc):
            if said in seen:
                errors.append(f"{name}: {said} is in {seen[said]} already")
            seen.setdefault(said, name)
        for _, entries in _pictures(doc):
            for image in filter(None, (e.get("image") for e in entries)):
                if image in shown:
                    errors.append(f"{name}: {image} is shown in {shown[image]} already")
                shown.setdefault(image, name)
    return errors


def _read(folder: Path, root: Path) -> dict[str, Any]:
    return {
        p.relative_to(root).as_posix(): json.loads(p.read_text(encoding="utf-8"))
        for p in sorted(folder.glob("*.json"))
    }


def check(content: Path, drafts: Path) -> list[str]:
    """Every paper of data/content/ and data/drafts/, alone and against the others."""
    papers = _read(content / "exams", content)
    papers |= {f"drafts/{n}": d for n, d in _read(drafts / "exams", drafts).items()}
    if not papers:
        return []
    formats = json.loads((content / "exam-formats.json").read_text(encoding="utf-8"))["levels"]
    errors = []
    for name, doc in papers.items():
        fmt = next(f for f in formats if f["level"] == doc["level"])
        sections = fmt["sections" if doc["length"] == "full" else "miniSections"]
        errors += [f"{name}: {e}" for e in paper(doc, sections)]
    return errors + repeats(papers, _read(content / "quiz", content))
