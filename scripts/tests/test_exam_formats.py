"""data/content/exam-formats.json, written by hand, against the tables of the docs it comes from.

A number changed in a document or in the file fails here.
"""

import json
import re
from typing import Any

import pytest

import content_check as C

LEVELS: list[dict[str, Any]] = json.loads(
    (C.ROOT / "data" / "content" / "exam-formats.json").read_text(encoding="utf-8")
)["levels"]
NAMES = ["HSK 1", "HSK 2", "HSK 3", "HSK 4", "HSK 5", "HSK 6", "HSK 7–9"]


def doc(name: str, start: str, end: str) -> str:
    text = (C.ROOT / "docs" / name).read_text(encoding="utf-8")
    text = text[text.index(f"\n{start}") + 1 :]
    return text[: text.index(f"\n{end}")]


def rows(section: str) -> list[list[str]]:
    """The HSK level rows of the section's first table, without bold marks."""
    found: list[list[str]] = []
    for line in section.replace("**", "").splitlines():
        if line.startswith("| HSK "):
            found.append([cell.strip() for cell in line.strip("|").split("|")])
        elif found:
            break
    return found


FULL = rows(doc("test-me.md", "### 2.1", "### 2.2"))
MINI = rows(doc("test-me.md", "### 2.2", "## 3."))
ACCOUNT = rows(doc("account.md", "## 6.", "## 7."))
SPEAKING = rows(doc("test-me-speaking.md", "### 3.1", "### 3.2"))
SEVEN = doc("hsk-exam-format.md", "## 7.", "## 8.")
NAMED = rows(re.sub(r"(?m)^\| (\d)", r"| HSK \1", doc("hsk-exam-format.md", "### 8.4", "## 9.")))


def counts(sections: list[dict[str, Any]]) -> dict[str, dict[str, int]]:
    return {s["id"]: {p["id"]: p["items"] for p in s["parts"]} for s in sections}


def per_section(cell: str) -> dict[str, int]:
    return {s: int(n) for s, n in re.findall(r"\b([LRWTS]) (\d+)", cell)}


def per_part(cell: str) -> dict[str, int]:
    return {p: int(n) for p, n in re.findall(r"\b([LRW]\d):(\d+)", cell)}


def minutes(cell: str) -> dict[str, int]:
    return {s: int(n) for s, n in re.findall(r"\b([LRWTS]) ≈?(\d+)m", cell)}


def check_sections(sections: list[dict[str, Any]], items: str, timers: str, total: int) -> None:
    got = counts(sections)
    sums = {s: sum(parts.values()) for s, parts in got.items()}
    assert sums == per_section(items)
    listed = per_part(items)
    assert listed.items() <= {p: n for parts in got.values() for p, n in parts.items()}.items()
    assert sum(sums.values()) == total
    assert {s["id"]: s["minutes"] for s in sections} == minutes(timers)


def test_the_tables_have_every_level() -> None:
    assert [r[0] for r in FULL] == [r[0] for r in MINI] == [r[0] for r in ACCOUNT] == NAMES
    assert [f["level"] for f in LEVELS] == list(range(1, 8))


@pytest.mark.parametrize("n", range(7), ids=NAMES)
def test_full_mock(n: int) -> None:
    """docs/test-me.md §2.1."""
    _, parts, timers, transfer, audio, _, pinyin, score = FULL[n]
    fmt = LEVELS[n]
    total = re.search(r"Total (\d+)", parts)
    assert total
    check_sections(fmt["sections"], parts, timers, int(total[1]))
    after = re.match(r"\+(\d+)m", transfer)
    assert fmt["transferMin"] == (int(after[1]) if after else 0)
    assert fmt["computerOnly"] == ("iBT only" in transfer)
    assert f"×{fmt['listenPlays']}" in audio
    assert fmt["pinyin"] == ("all" if n < 2 else "gap_only" if n == 2 else "none")
    assert pinyin.startswith(("On",) if n < 2 else ("Off",))
    official = re.search(r"\((?:~)?(\d+)m (?:official|total)\)", timers)
    assert official
    spent = sum(s["minutes"] for s in fmt["sections"]) + fmt["transferMin"]
    assert spent == int(official[1])
    out_of = re.search(r"Total /(\d+)", score)
    assert fmt["maxScore"] == (int(out_of[1]) if out_of else None)
    line = re.search(r"Pass (\d+)|\((\d+) common benchmark", score)
    assert fmt["passScore"] == (int(line[1] or line[2]) if line else None)
    assert fmt["official"] == bool(re.search(r"Pass \d+", score))


@pytest.mark.parametrize("n", range(6), ids=NAMES[:6])
def test_mini_mock(n: int) -> None:
    """docs/test-me.md §2.2."""
    _, total, parts, timers = MINI[n]
    mini = LEVELS[n]["miniSections"]
    check_sections(mini, parts, timers, int(total))
    assert per_part(parts) == {p: c for s in counts(mini).values() for p, c in s.items()}
    stated = re.search(r"\(~(\d+)m\)", timers)
    assert stated
    assert sum(s["minutes"] for s in mini) == int(stated[1])


def test_no_mini_mock_at_hsk_7_9() -> None:
    assert MINI[6][1] == "–"
    assert LEVELS[6]["miniSections"] is None


@pytest.mark.parametrize("n", range(7), ids=NAMES)
def test_pass_lines_of_account(n: int) -> None:
    """docs/account.md §6."""
    cell, fmt = ACCOUNT[n][5], LEVELS[n]
    line = re.search(r"(\d{3}) / (\d{3})", cell)  # 7-9 has only band numbers
    wanted = (int(line[1]), int(line[2])) if line else (None, None)
    assert (fmt["passScore"], fmt["maxScore"]) == wanted
    assert [s["id"] for s in fmt["sections"]] == re.findall(r"\b[LRWTS]\b", cell.split("·")[0])
    assert fmt["official"] == ("No official" not in cell and line is not None)


@pytest.mark.parametrize(
    ("level", "part", "items"),
    [
        (7, "L", [10, 12, 18]),
        (7, "R", [21, 5, 14]),
        (7, "W", [1, 1]),
    ],
)
def test_part_counts_of_hsk_7_9_in_the_test_me_table(
    level: int, part: str, items: list[int]
) -> None:
    got = counts(LEVELS[level - 1]["sections"])[part]
    assert list(got.values()) == items


def test_parts_of_hsk_7_9() -> None:
    """docs/hsk-exam-format.md §7: the items of each row, objective and typed."""
    table: dict[str, int] = {}
    for section, n, cell in re.findall(
        r"^\| (Listening|Reading|Writing|Translation|Speaking) (\d) \|[^|]*\|[^|]*\| ([\d +]+) \|",
        SEVEN,
        re.M,
    ):
        table[f"{section[0]}{n}"] = sum(int(x) for x in cell.split("+"))
    # "Speaking" and "Translation" start with their section ids
    table = {("T" + k[1] if k[0] == "T" else k): v for k, v in table.items()}
    got = {p: c for s in counts(LEVELS[6]["sections"]).values() for p, c in s.items()}
    assert got == table
    speaking = [p["items"] for p in LEVELS[6]["speaking"]["parts"]]
    assert speaking == [table["S1"], table["S2"], table["S3"]]


@pytest.mark.parametrize("n", range(7), ids=NAMES)
def test_writing_minimums(n: int) -> None:
    """docs/test-me.md §2.1: the ≥ N字 marks of a level, in the order of its writing parts."""
    wanted = [int(x) for x in re.findall(r"≥(\d+)", FULL[n][1])]
    assert [w["minChars"] for w in LEVELS[n]["writingMinChars"]] == wanted
    listed = re.findall(r"(W\d):1 ≥", FULL[n][1])
    parts = [w["part"] for w in LEVELS[n]["writingMinChars"]]
    assert parts == (listed or (["W1", "W2"] if wanted else []))


def test_no_speaking_test_at_hsk_1_and_2() -> None:
    """docs/test-me-speaking.md §3.1."""
    assert SPEAKING[0][0] == "HSK 1–2"
    assert [f["speaking"] for f in LEVELS[:2]] == [None, None]


@pytest.mark.parametrize("level", [3, 4, 5, 6, 7])
def test_speaking(level: int) -> None:
    """docs/test-me-speaking.md §3.1."""
    row = next(r for r in SPEAKING if r[0].startswith("HSK 7" if level == 7 else f"HSK {level}"))
    speaking = LEVELS[level - 1]["speaking"]
    total = re.search(r"~(\d+) min", row[3])
    assert total
    assert speaking["minutes"] == int(total[1])
    names = [p["name"] for p in speaking["parts"]]
    if level == 7:
        assert names == re.findall(r"^\| (Speaking \d) \|", SEVEN, re.M)
    else:  # docs/hsk-exam-format.md §8.4 names the parts; HSK 6 has the structure of 5
        named = next(r for r in NAMED if r[0] == f"HSK {min(level, 5)}")
        said = re.sub(r" \d+ ", " ", named[1]).lower()
        assert all(name.lower() in said for name in names)
    text = SPEAKING[3][1] if level == 6 else row[1]  # "Same 3-part structure as Level 5"
    if level < 7:
        first = re.search(r"(\d+) items", text)
        pictures = re.search(r"(\d+) pictures", text)
        questions = re.search(r"(\d+) questions", text)
        assert first and questions
        wanted = [int(first[1]), int(pictures[1]) if pictures else 1, int(questions[1])]
        assert [p["items"] for p in speaking["parts"]] == wanted
