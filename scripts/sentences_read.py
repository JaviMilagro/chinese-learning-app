"""Ask the second reader which orders of the cut sentences are right (never paid: agy).

usage: python scripts/sentences_read.py LEVEL [MODEL]

docs/vocabulary.md, games: a reader of another model, shown the shuffled tiles and the English,
first lists every right order by itself; then it judges every one-tile move and swap of the
writer's orders and its own. Only what was asked is kept, in scripts/sentences/hsk<N>.read.json,
after every batch, so a run that stops can be run again. It runs `agy` in an empty folder and
gives it no permission to read or change anything. `agy usage` shows what is left of its week.
"""

import json
import random
import re
import shutil
import subprocess
import sys
import tempfile
from collections.abc import Callable, Sequence
from typing import Any

import sentences_build as S
from console import utf8_output

MODEL = "gemini-4-neon-high"
LIMIT = 11_000  # characters of a batch's items: the command line holds 32 767

LIST = """You are checking a Chinese word-order game for learners of Mandarin (HSK). Each item has \
an English sentence and numbered Chinese tiles in random order.
For each item, using every tile exactly once, list EVERY order that is natural, grammatical \
Mandarin and means the English: every order a good teacher would have to mark correct. Consider \
time words before or after the subject, time and place before the subject, the order of two \
clauses, and the topic put first. Commas and end punctuation may go wherever needed. Leave out \
any order that is ungrammatical, unidiomatic or changes the meaning. If no order works, give [].
Answer with JSON only, every item present, tile numbers in your orders: {"1": [[3,1,2]], "2": []}
Use no tool.

"""

JUDGE = """You are checking a Chinese word-order game for learners of Mandarin (HSK). Each item \
has \
an English sentence and numbered candidate sentences made of the same words in other orders.
For each item, give the numbers of EVERY candidate that is natural, grammatical Mandarin and \
means the English: one a good teacher could not mark wrong for this English. Commas and end \
punctuation may go wherever needed. A candidate that is ungrammatical, unidiomatic or changes the \
meaning is not accepted. Judge each candidate by itself; often none is acceptable.
Answer with JSON only, every item present: {"1": [2, 5], "2": []}
Use no tool.

"""


def ask(prompt: str, model: str) -> dict[str, Any]:
    agy = shutil.which("agy")
    if not agy:
        raise SystemExit("agy is not installed")
    with tempfile.TemporaryDirectory() as empty:
        run = subprocess.run(
            [agy, "-p", prompt, "--model", model, "--output-format", "json"],
            cwd=empty, capture_output=True, encoding="utf-8", timeout=900, check=True,
        )  # fmt: skip
    reply = json.loads(run.stdout)
    if reply["status"] != "SUCCESS":
        raise ValueError(f"agy: {reply['status']}")
    return answer_of(reply["response"])


def answer_of(text: str) -> dict[str, Any]:
    """The JSON object of a reply that may wrap it in a code fence or a sentence."""
    found = re.search(r"\{.*\}", text, re.DOTALL)
    if not found:
        raise ValueError("no JSON in the reply")
    doc = json.loads(found[0])
    if not isinstance(doc, dict):
        raise ValueError("not an object")
    return doc


def batches(items: Sequence[tuple[S.Cut, str]]) -> list[list[tuple[S.Cut, str]]]:
    out: list[list[tuple[S.Cut, str]]] = []
    size = LIMIT
    for cut, text in items:
        if size + len(text) > LIMIT:
            out.append([])
            size = 0
        out[-1].append((cut, text))
        size += len(text)
    return out


def shuffled(cut: S.Cut) -> list[str]:
    words = [t.hanzi for t in cut.tiles]
    random.Random(S.read_key(cut)).shuffle(words)
    return words


def list_item(cut: S.Cut) -> str:
    tiles = "  ".join(f"{n}) {w}" for n, w in enumerate(shuffled(cut), 1))
    return f"{cut.english}\n{tiles}"


def take_list(cut: S.Cut, given: Any) -> list[str]:
    words, out = shuffled(cut), []
    for order in given:
        if sorted(order) != list(range(1, len(words) + 1)):
            raise ValueError(f"{cut.key}: {order} is not an order of its tiles")
        out.append(" ".join(words[n - 1] for n in order))
    return out


def judge_item(cut: S.Cut, asked: list[str]) -> str:
    rows = "\n".join(f"{n}) {o.replace(' ', '')}" for n, o in enumerate(asked, 1))
    return f"{cut.english}\n{rows}"


def numbered(batch: Sequence[tuple[S.Cut, str]]) -> str:
    return "\n\n".join(f"Item {n}: {text}" for n, (_, text) in enumerate(batch, 1))


def rounds(
    level: int,
    wanted: Callable[[S.Cut, dict[str, Any] | None], tuple[str, Any] | None],
    prompt: str,
    take: Callable[[S.Cut, Any, Any, dict[str, Any]], None],
    model: str,
) -> None:
    """Ask about every sentence that `wanted` has a question for, and keep each answer."""
    cuts, errors = S.parse(level)
    if errors:
        raise SystemExit("\n".join(errors))
    read = S.reader_of(level)
    path = S.CUTS / f"hsk{level}.read.json"
    asked = {}
    items = []
    for cut in cuts:
        question = wanted(cut, read.get(S.read_key(cut)))
        if question:
            items.append((cut, question[0]))
            asked[cut.key] = question[1]
    todo = batches(items)
    for n, batch in enumerate(todo, 1):
        print(f"batch {n} of {len(todo)}: {len(batch)} sentences", flush=True)
        try:
            answers = ask(prompt + numbered(batch), model)
        except (ValueError, subprocess.SubprocessError) as why:
            print(f"  not kept: {why}")
            continue
        for number, (cut, _) in enumerate(batch, 1):
            try:
                take(cut, answers[str(number)], asked[cut.key], read)
            except (ValueError, KeyError, TypeError) as why:
                print(f"  {cut.key}: not kept: {why}")
        text = json.dumps(read, ensure_ascii=False, indent=0, sort_keys=True)
        path.write_text(text + "\n", encoding="utf-8", newline="\n")


def listing(level: int, model: str) -> None:
    def wanted(cut: S.Cut, read: dict[str, Any] | None) -> tuple[str, None] | None:
        return None if read else (list_item(cut), None)

    def take(cut: S.Cut, given: Any, _: None, read: dict[str, Any]) -> None:
        read[S.read_key(cut)] = {"listed": take_list(cut, given), "judged": {}}

    rounds(level, wanted, LIST, take, model)


def judging(level: int, model: str) -> None:
    def wanted(cut: S.Cut, read: dict[str, Any] | None) -> tuple[str, list[str]] | None:
        orders = S.unasked(cut, read) if read else []
        return (judge_item(cut, orders), orders) if orders else None

    def take(cut: S.Cut, given: Any, orders: list[str], read: dict[str, Any]) -> None:
        if not all(isinstance(n, int) and 0 < n <= len(orders) for n in given):
            raise ValueError(f"{given} are not candidate numbers")
        judged = read[S.read_key(cut)]["judged"]
        judged.update({o: n in given for n, o in enumerate(orders, 1)})

    rounds(level, wanted, JUDGE, take, model)


def main(args: list[str]) -> None:
    level = int(args[0])
    model = args[1] if len(args) > 1 else MODEL
    listing(level, model)
    judging(level, model)


if __name__ == "__main__":
    utf8_output()
    main(sys.argv[1:])
