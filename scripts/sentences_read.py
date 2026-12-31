"""Ask the second reader which orders of the cut sentences are right (agy, or claude).

usage: python scripts/sentences_read.py LEVEL [MODEL] [JOBS]

docs/vocabulary.md, games: a reader of another model, shown the shuffled tiles and the English,
first lists by itself the neutral written orders; then it judges every one-tile move and swap of
the orders known. Each answer is kept with its model in
scripts/sentences/hsk<N>.read.json, after every batch, so a run that stops can be run again; what
belongs to a cut that no longer exists is left out.

A MODEL named claude-… is asked through `claude -p`, any other through `agy`; the read file keeps
which model read each sentence. With no MODEL a sentence is judged by the model that listed it.
Either runs in an empty folder, in a new conversation, with no
permission to read or change anything; claude has no tools, settings or project instructions.
`agy usage` shows what is left of agy's week. JOBS batches are asked side by side (1 if not given).
"""

import json
import random
import re
import shutil
import subprocess
import sys
import tempfile
from collections.abc import Callable, Sequence
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any

import sentences_build as S
from console import utf8_output

MODEL = "gemini-4-neon-high"
LIMIT = 20_000  # characters of a batch's items: the command line holds 32 767

NEUTRAL = """A NEUTRAL order is a written sentence with the neutral meaning, one a teacher would \
offer as a model. Moving a time or a place word is the usual case. Everything else does not count: \
an order said only to stress something or as an afterthought (几岁了你女儿, 开车我爸爸会), and \
whatever is ungrammatical, unidiomatic or has another meaning.
"""

LIST = f"""You are checking a Chinese word-order game for learners of Mandarin (HSK). Each item \
has \
an English sentence and numbered Chinese tiles in random order. Using every tile exactly once, \
list EVERY neutral order that means the English. Consider time words before or after the subject, \
time and place before the subject, the order of two clauses, and the topic put first. Commas and \
end punctuation may go wherever needed.
{NEUTRAL}Answer with JSON only, every item present, tile numbers in your orders:
{{"1": {{"neutral": [[3,1,2]]}}, "2": {{"neutral": []}}}}
Use no tool.

"""

JUDGE = f"""You are checking a Chinese word-order game for learners of Mandarin (HSK). Each item \
has an English sentence and numbered candidate sentences made of the same words in other orders. \
For each item, give the numbers of the candidates that are NEUTRAL for this English; leave the \
others out. Commas and end punctuation may go wherever needed. Judge each candidate by itself; \
often none is.
{NEUTRAL}Answer with JSON only, every item present:
{{"1": {{"neutral": [2]}}, "2": {{"neutral": []}}}}
Use no tool.

"""


# no tool, no file, no setting and no project instruction: the prompt is all the reader sees
ALONE = [
    "--output-format", "json", "--tools", "", "--strict-mcp-config", "--setting-sources", "",
    "--safe-mode", "--disable-slash-commands", "--no-session-persistence",
    "--system-prompt", "Do what the message asks and answer as it says.",
]  # fmt: skip


def ask(prompt: str, model: str) -> dict[str, Any]:
    if model.startswith("claude-"):
        return ask_claude(prompt, model)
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


def ask_claude(prompt: str, model: str) -> dict[str, Any]:
    claude = shutil.which("claude")
    if not claude:
        raise SystemExit("claude is not installed")
    with tempfile.TemporaryDirectory() as empty:
        run = subprocess.run(
            [claude, "-p", "--model", model, *ALONE], input=prompt,
            cwd=empty, capture_output=True, encoding="utf-8", timeout=1800, check=True,
        )  # fmt: skip
    reply = json.loads(run.stdout)
    if reply["subtype"] != "success" or reply["is_error"]:
        raise ValueError(f"claude: {reply['subtype']}")
    if model not in reply["modelUsage"]:
        raise ValueError(f"claude: {model} did not answer")
    return answer_of(reply["result"])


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
    for order in given["neutral"]:
        if sorted(order) != list(range(1, len(words) + 1)):
            raise ValueError(f"{cut.key}: {order} is not an order of its tiles")
        out[" ".join(words[n - 1] for n in order)] = "neutral"
    return out


def take_judged(given: Any, orders: list[str]) -> dict[str, str]:
    numbers = given["neutral"]
    if not all(isinstance(n, int) and 0 < n <= len(orders) for n in numbers):
        raise ValueError(f"{numbers} are not candidate numbers")
    return dict.fromkeys(orders, "wrong") | {orders[n - 1]: "neutral" for n in numbers}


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
    model: str | None,
    jobs: int = 1,
) -> None:
    """Ask about every sentence that `wanted` has a question for, and keep each answer."""
    cuts, errors = S.parse(level)
    if errors:
        raise SystemExit("\n".join(errors))
    read = S.reader_of(level)
    path = S.CUTS / f"hsk{level}.read.json"
    asked = {}
    items: dict[str, list[tuple[S.Cut, str]]] = {}  # by the model that is asked
    for cut in cuts:
        if not S.played(level, cut):
            continue
        answers = read.get(S.read_key(cut))
        question = wanted(cut, answers)
        if question:
            who = model or (answers or {}).get("model", MODEL)
            items.setdefault(who, []).append((cut, question[0]))
            asked[cut.key] = question[1]

    def keep() -> None:
        """Write what was answered about the cuts there are now."""
        kept = {S.read_key(c): read[S.read_key(c)] for c in cuts if S.read_key(c) in read}
        text = json.dumps(kept, ensure_ascii=False, indent=0, sort_keys=True)
        path.write_text(text + "\n", encoding="utf-8", newline="\n")

    keep()  # also when there is nothing to ask
    todo = [(who, batch) for who, of in items.items() for batch in batches(of)]
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        sent = {pool.submit(ask, prompt + numbered(b), who): b for who, b in todo}
        for n, done in enumerate(as_completed(sent), 1):
            batch = sent[done]
            print(f"batch {n} of {len(todo)}: {len(batch)} sentences", flush=True)
            try:
                answers = done.result()
            except (ValueError, subprocess.SubprocessError) as why:
                print(f"  not kept: {why}")
                continue
            for number, (cut, _) in enumerate(batch, 1):
                try:
                    take(cut, answers[str(number)], asked[cut.key], read)
                except (ValueError, KeyError, TypeError) as why:
                    print(f"  {cut.key}: not kept: {why}")
            keep()


def listing(level: int, model: str, jobs: int = 1) -> None:
    def wanted(cut: S.Cut, read: dict[str, Any] | None) -> tuple[str, None] | None:
        return None if read else (list_item(cut), None)

    def take(cut: S.Cut, given: Any, _: None, read: dict[str, Any]) -> None:
        listed = take_list(cut, given)
        read[S.read_key(cut)] = {"model": model, "listed": listed, "judged": {}}

    rounds(level, wanted, LIST, take, model, jobs)


def judging(level: int, model: str | None, jobs: int = 1) -> None:
    def wanted(cut: S.Cut, read: dict[str, Any] | None) -> tuple[str, list[str]] | None:
        orders = S.unasked(cut, read) if read else []
        return (judge_item(cut, orders), orders) if orders else None

    def take(cut: S.Cut, given: Any, orders: list[str], read: dict[str, Any]) -> None:
        answers = read[S.read_key(cut)]
        if model and answers["model"] != model:
            raise ValueError(f"{cut.key}: listed by {answers['model']}")
        answers["judged"].update(take_judged(given, orders))

    rounds(level, wanted, JUDGE, take, model, jobs)


def main(args: list[str]) -> None:
    level = int(args[0])
    model = args[1] if len(args) > 1 else None
    jobs = [int(n) for n in args[2:3]]
    listing(level, model or MODEL, *jobs)
    for _ in range(3):  # an order accepted in one round has moves to judge in the next
        judging(level, model, *jobs)


if __name__ == "__main__":
    utf8_output()
    main(sys.argv[1:])
