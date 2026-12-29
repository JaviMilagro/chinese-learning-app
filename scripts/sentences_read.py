"""Ask the second reader which orders of the cut sentences are right (never paid: agy).

usage: python scripts/sentences_read.py LEVEL [MODEL]

docs/vocabulary.md, games: a reader of another model, shown the shuffled tiles and the English,
first lists by itself the neutral written orders and those only spoken; then it judges every
one-tile move and swap of the orders known. Each answer is kept with its model in
scripts/sentences/hsk<N>.read.json, after every batch, so a run that stops can be run again; what
belongs to a cut that no longer exists is left out. It runs `agy` in an empty folder and gives it
no permission to read or change anything. `agy usage` shows what is left of its week.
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
LIMIT = 20_000  # characters of a batch's items: the command line holds 32 767

KINDS = """There are two kinds of right order. NEUTRAL: a written sentence with the neutral \
meaning, one a teacher would offer as a model. Moving a time or a place word is the usual case. \
SPOKEN: an order people do say, to stress something or as an afterthought, but a teacher would \
not offer: the object put first (开车我爸爸会, 牛奶你要喝吗), or a part added after the sentence \
(几岁了你女儿, 真大你家的狗, 明天上午请您来老师). Everything else is wrong: ungrammatical, \
unidiomatic or another meaning.
"""

LIST = f"""You are checking a Chinese word-order game for learners of Mandarin (HSK). Each item \
has \
an English sentence and numbered Chinese tiles in random order. Using every tile exactly once, \
list EVERY order that means the English, each under its kind. Consider time words before or after \
the subject, time and place before the subject, the order of two clauses, and the topic put \
first. Commas and end punctuation may go wherever needed.
{KINDS}Answer with JSON only, every item present, tile numbers in your orders:
{{"1": {{"neutral": [[3,1,2]], "spoken": [[2,3,1]]}}, "2": {{"neutral": [], "spoken": []}}}}
Use no tool.

"""

JUDGE = f"""You are checking a Chinese word-order game for learners of Mandarin (HSK). Each item \
has an English sentence and numbered candidate sentences made of the same words in other orders. \
For each item, give the numbers of the candidates that are NEUTRAL and of those that are SPOKEN \
for this English; leave the wrong ones out. Commas and end punctuation may go wherever needed. \
Judge each candidate by itself; often all are wrong.
{KINDS}Answer with JSON only, every item present:
{{"1": {{"neutral": [2], "spoken": [5]}}, "2": {{"neutral": [], "spoken": []}}}}
Use no tool.

"""


def ask(prompt: str, model: str) -> dict[str, Any]:
    agy = shutil.which("agy")
    if not agy:
        raise SystemExit("agy is not installed")
    with tempfile.TemporaryDirectory() as empty:
        run = subprocess.run(
            [agy, "-p", prompt, "--model", model, "--output-format", "json"],
            cwd=empty, capture_output=True, encoding="utf-8", timeout=1800, check=True,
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
    return f"{cut.source.english}\n{tiles}"


def take_list(cut: S.Cut, given: Any) -> dict[str, str]:
    words, out = shuffled(cut), {}
    for kind in ("spoken", "neutral"):  # an order given as both is neutral
        for order in given[kind]:
            if sorted(order) != list(range(1, len(words) + 1)):
                raise ValueError(f"{cut.key}: {order} is not an order of its tiles")
            out[" ".join(words[n - 1] for n in order)] = kind
    return out


def take_judged(given: Any, orders: list[str]) -> dict[str, str]:
    out = {o: "wrong" for o in orders}
    for kind in ("spoken", "neutral"):
        numbers = given[kind]
        if not all(isinstance(n, int) and 0 < n <= len(orders) for n in numbers):
            raise ValueError(f"{numbers} are not candidate numbers")
        out.update({orders[n - 1]: kind for n in numbers})
    return out


def judge_item(cut: S.Cut, asked: list[str]) -> str:
    rows = "\n".join(f"{n}) {o.replace(' ', '')}" for n, o in enumerate(asked, 1))
    return f"{cut.source.english}\n{rows}"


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
        kept = {S.read_key(c): read[S.read_key(c)] for c in cuts if S.read_key(c) in read}
        text = json.dumps(kept, ensure_ascii=False, indent=0, sort_keys=True)
        path.write_text(text + "\n", encoding="utf-8", newline="\n")


def listing(level: int, model: str) -> None:
    def wanted(cut: S.Cut, read: dict[str, Any] | None) -> tuple[str, None] | None:
        return None if read else (list_item(cut), None)

    def take(cut: S.Cut, given: Any, _: None, read: dict[str, Any]) -> None:
        listed = take_list(cut, given)
        read[S.read_key(cut)] = {"model": model, "listed": listed, "judged": {}}

    rounds(level, wanted, LIST, take, model)


def judging(level: int, model: str) -> None:
    def wanted(cut: S.Cut, read: dict[str, Any] | None) -> tuple[str, list[str]] | None:
        orders = S.unasked(cut, read) if read else []
        return (judge_item(cut, orders), orders) if orders else None

    def take(cut: S.Cut, given: Any, orders: list[str], read: dict[str, Any]) -> None:
        answers = read[S.read_key(cut)]
        if answers["model"] != model:
            raise ValueError(f"{cut.key}: listed by {answers['model']}")
        answers["judged"].update(take_judged(given, orders))

    rounds(level, wanted, JUDGE, take, model)


def main(args: list[str]) -> None:
    level = int(args[0])
    model = args[1] if len(args) > 1 else MODEL
    listing(level, model)
    for _ in range(3):  # an order accepted in one round has moves to judge in the next
        judging(level, model)


if __name__ == "__main__":
    utf8_output()
    main(sys.argv[1:])
