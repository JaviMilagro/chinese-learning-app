"""Sends the same made-up answers to the model of the server's provider, as a mock's marking does, and writes the
replies side by side with their cost, so that DeepSeek's marking can be compared with Claude's.

Run by hand from server/, never in CI: uv run python -m judge.run
It reads AI_PROVIDER and the key from the environment or server/.env, and calls the real service: it costs money. A
run spends at most 0.20 US dollars and stops there; run it again to go on with the groups that have no reply yet.
What it writes is in server/judge/out/, which Git ignores: one file for each model, and compare.md with them all.
"""

import json
import time
from pathlib import Path
from typing import Any

from app.errors import ApiError, Code, ProviderError
from app.services import mock_marking
from app.services.claude import ModelClient, Spent
from app.services.deepseek import PRICES, model_of
from app.settings import Settings

HERE = Path(__file__).parent
OUT = HERE / "out"
LIMIT = 0.20
# A reply of five sentences with its thinking needs about this much room: with less left, nothing is asked.
LEAST_TOKENS = 3000


def _items(group: dict[str, Any]) -> dict[str, Any]:
    return {one["id"]: {"prompt": {"givenWord": one["word"], "alt": one["picture"]}} for one in group["answers"]}


def _room(model: ModelClient, sent: int, left: float) -> int:
    """The tokens a reply may take without the call passing what is left. No text is more tokens than it has
    characters, so `sent` characters bound what is read."""
    price = model.price("marking")
    return int((left - sent * price.input / 1_000_000) * 1_000_000 / price.output)


def _ask(model: ModelClient, group: dict[str, Any], left: float) -> dict[str, Any] | None:
    """One call for a group of answers: its replies and cost, or None when it no longer fits in what is left."""
    level = group["level"]
    # A blank answer scores 0 in the app without going to the model.
    waiting = {one["id"]: one["answer"] for one in group["answers"] if one["answer"].strip()}
    tasks = mock_marking.tasks_of(_items(group), waiting)
    sent = len(mock_marking.prompt_of(level)) + len(model.added(mock_marking.Marks))
    sent += len(json.dumps({"tasks": tasks}, ensure_ascii=False))
    room = _room(model, sent, left)
    if room < LEAST_TOKENS:
        return None
    model.max_tokens = min(model.max_tokens, room)
    billed: list[Spent] = []
    model.spent = billed.append
    # One call for a group, so that the limit holds, and a model's unusable reply is seen.
    model.attempts = 1
    result: dict[str, Any] = {"replies": {}}
    asked = time.monotonic()
    surely_free = False
    try:
        # The app's own step, so that what the app would reject is rejected here too.
        marked = mock_marking.ask_marks(model, level, tasks)
        result["replies"] = {item: one.model_dump() for item, one in marked.items()}
    except ProviderError as error:
        result["failed"] = error.code.value
        surely_free = True
    except ApiError as error:
        result["failed"] = error.code.value
    result["seconds"] = round(time.monotonic() - asked)
    # What counts against the limit: a call that told no cost may have cost all it could.
    price = model.price("marking")
    worst = 0.0 if surely_free else (sent * price.input + model.max_tokens * price.output) / 1_000_000
    result["dollars"] = billed[0].dollars(price) if billed else worst
    return result


def _shown(items: dict[str, Any], one: dict[str, Any], reply: dict[str, Any] | None) -> str:
    """What the learner would be shown for one answer, on one line of the table."""
    if not one["answer"].strip():
        return "**0**, blank, not sent"
    if reply is None:
        return "no reply"
    checked = mock_marking.feedback(items[one["id"]], one["answer"], mock_marking.Marked.model_validate(reply))
    said = [f"**{checked['estimatedScore']}**", checked["correctedText"]]
    said += [f"{c['id']} {c['score']}: {c['note']}" for c in checked["criteria"]]
    said += [f"{e['original']} → {e['corrected']}: {e['reason']}" for e in checked["edits"]]
    return "<br>".join(said).replace("|", "\\|").replace("\n", " ")


def _table(groups: list[dict[str, Any]], runs: dict[str, dict[str, Any]]) -> str:
    models = sorted(runs)
    lines = ["# Marking, side by side", ""]
    if any(model in PRICES for model in models):
        lines += ["DeepSeek's costs are at its peak price; off-peak is half.", ""]
    for model in models:
        marked = [group for group in runs[model].values() if "failed" not in group]
        total = sum(group["dollars"] for group in marked)
        lines.append(f"- {model}: {len(marked)} of {len(groups)} groups marked, ${total:.4f} for them")
    lines += ["", "| answer | " + " | ".join(models) + " |", "|---" * (len(models) + 1) + "|"]
    for number, group in enumerate(groups):
        items = _items(group)
        for one in group["answers"]:
            asked = f"{one['id']} HSK {group['level']}, {one['kind']}<br>{one['word']}: {one['answer']}"
            replies = [runs[model].get(str(number), {}).get("replies", {}).get(one["id"]) for model in models]
            lines.append(f"| {asked} | " + " | ".join(_shown(items, one, reply) for reply in replies) + " |")
    return "\n".join(lines) + "\n"


def run(model: ModelClient, out: Path = OUT, limit: float = LIMIT) -> float:
    """What this run spent, in US dollars."""
    groups: list[dict[str, Any]] = json.loads((HERE / "answers.json").read_text("utf-8"))
    out.mkdir(exist_ok=True)
    name = model.model_for("marking")
    path = out / f"{name}.json"
    done: dict[str, Any] = json.loads(path.read_text("utf-8")) if path.exists() else {}
    spent, most = 0.0, model.max_tokens
    # Those never asked first, so that one that always fails holds none of them back.
    waiting = [number for number in range(len(groups)) if done.get(str(number), {"failed": True}).get("failed")]
    for number in sorted(waiting, key=lambda number: str(number) in done):
        group = groups[number]
        model.max_tokens = most
        result = _ask(model, group, limit - spent)
        if result is None:
            print(f"Stopped at ${spent:.4f}: run again for the rest.")
            break
        spent += result["dollars"]
        done[str(number)] = result
        # After each call, so that what was paid for is kept.
        path.write_text(json.dumps(done, ensure_ascii=False, indent=1), "utf-8")
        outcome = result.get("failed", "marked")
        cost = f"${result['dollars']:.4f}"
        print(f"Group {number + 1} of {len(groups)}: {outcome}, {cost}, {result['seconds']} s")
        # No balance or a refused key: the next would be refused too.
        if outcome == Code.NOT_AVAILABLE:
            break
    runs = {file.stem: json.loads(file.read_text("utf-8")) for file in out.glob("*.json")}
    (out / "compare.md").write_text(_table(groups, runs), "utf-8")
    print(f"This run: ${spent:.4f}. The table: {out / 'compare.md'}")
    return spent


def main() -> None:
    model = model_of(Settings())
    if model is None:
        raise SystemExit("No key for the provider of AI_PROVIDER.")
    run(model)


if __name__ == "__main__":
    main()
