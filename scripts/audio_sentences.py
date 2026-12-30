r"""Record the sentences of Build the sentence that have no recording.

  python scripts/audio_sentences.py TAKES --plan [ID ...]            what a run would spend
  python scripts/audio_sentences.py TAKES --limit CREDITS [ID ...]   record and release

The batch is every sentence of data/content/games/sentences/ whose `audio` is null, or the ids
named. They are read as the word cards' examples are, so that a new sentence sounds like an old
one: by Yun, as written, with no tag, and at the voice's own pace (PACE).

TAKES, its takes, heard.json and picks.json, --retake, the two models, the price and the one run at
a time are those of audio_clips.py, whose docstring says how they work. A sentence whose take is not
heard as written stays without `audio` and is listed; so does one whose recording is not.

A release writes assets/audio/games/<id>.mp4 and its line in manifest.json there, builds the game's
files again (sentences_build.py sets `audio` where the manifest says the sentence's present text)
and runs audio_check.py over the recordings and content_check.py over the content. A run first
builds the game's files from what is there, so a run that was broken off is finished by the same
command, and it removes each recording and manifest line that no sentence names any more.

A real run needs what audio_clips.py needs. --plan needs neither a key nor the models.
"""

import argparse
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path
from typing import Any

import audio_check as A
import audio_clips as R
import content_check as C
import sentences_build as S
from console import utf8_output

# the fastest a sentence is left, in Chinese characters a minute; None: as the take was said, about
# 310, which is the pace of the word cards' examples. A take is kept as it came, so another pace
# costs nothing: empty assets/audio/games/ and run again.
PACE: int | None = None


def folder(paths: R.Paths) -> Path:
    return paths.assets / "audio" / "games"


def manifest(paths: R.Paths) -> dict[str, str]:
    path = folder(paths) / "manifest.json"
    found: dict[str, str] = R.read(path) if path.is_file() else {}
    return found


def built(paths: R.Paths) -> tuple[dict[int, str], list[str]]:
    """The game's files as sentences_build.py would write them now, and why it cannot."""
    cuts = paths.root / "scripts" / "sentences"
    files, errors = {}, []
    for level in R.LEVELS:
        if (cuts / f"hsk{level}.txt").is_file():
            files[level], wrong = S.build(level, paths.content, cuts, paths.assets)
            errors += wrong
    return files, errors


def write_games(paths: R.Paths, files: dict[int, str]) -> None:
    for level, text in files.items():
        R.write(paths.content / "games" / "sentences" / f"hsk{level}.json", text)


def entries(files: dict[int, str]) -> list[dict[str, Any]]:
    return [e for text in files.values() for e in json.loads(text)]


def silent(paths: R.Paths, files: dict[int, str]) -> dict[str, R.Said]:
    """id -> what there is to say, of each sentence that has no recording."""
    cuts = paths.root / "scripts" / "sentences"
    quiet = {e["id"] for e in entries(files) if e["audio"] is None}
    found: dict[str, R.Said] = {}
    for level in files:
        for cut in S.parse(level, paths.content, cuts)[0]:
            ident = f"hsk{level}-s-{cut.number:03}"
            if ident in quiet:
                said = cut.source.text
                key = R.sentence_key(R.SENTENCE_VOICE, said)
                found[ident] = R.Said(key, R.SENTENCE_VOICE, said, said, PACE, cut.source.pinyin)
    return found


def settle(paths: R.Paths, files: dict[int, str]) -> None:
    """A recording or a manifest line that no sentence names goes: of a changed or removed
    sentence, or left by a release that stopped. So does the record of a recording that went."""
    named = {Path(e["audio"]).stem for e in entries(files) if e["audio"]}
    for path in folder(paths).glob("*.mp4"):
        if path.stem not in named:
            path.unlink()
    lines = manifest(paths)
    kept = {i: text for i, text in lines.items() if i in named}
    if kept != lines:
        write_manifest(paths, kept)
    record: dict[str, A.Entry] = R.read(paths.record) if paths.record.is_file() else {}
    audio = paths.assets / "audio"
    left = {
        name: entry
        for name, entry in record.items()
        if not name.startswith("games/") or (audio / name).is_file()
    }
    if len(left) != len(record):
        R.write(paths.record, A.render(left))


def write_manifest(paths: R.Paths, lines: dict[str, str]) -> None:
    text = json.dumps(lines, ensure_ascii=False, indent=1) + "\n"
    R.write(folder(paths) / "manifest.json", text)


def release(
    paths: R.Paths, ident: str, own: R.Said, take: Path, studio: R.Studio, takes: R.Takes
) -> bool:
    """Make the sentence's recording from the take and put it in place, if it is heard as written
    or the take was picked by hand."""
    with tempfile.TemporaryDirectory() as aside:
        staged = Path(aside) / f"{ident}.mp4"
        samples = R.cut_take(studio, take, own)[0]
        studio.encode(samples, staged)
        found = studio.listener.transcripts(studio.listener.samples(staged))
        if not (takes.passes(own.text, found, own.pinyin) or own.key in takes.picks):
            print(f"{ident}: the recording of {own.key} was heard as {found}")
            takes.hear(take, found, own.pace)  # --retake records another
            return False
        folder(paths).mkdir(parents=True, exist_ok=True)
        shutil.move(staged, folder(paths) / f"{ident}.mp4")
    write_manifest(paths, manifest(paths) | {ident: own.text})
    return True


def record(paths: R.Paths, args: argparse.Namespace, make_studio: Any) -> int:
    takes = R.Takes(args.takes, A.pinyin_reading())
    files, errors = built(paths)
    if not errors and not args.plan:
        # before the content is checked: what was recorded and not yet written, and what is left
        # over, would each be an error of it
        write_games(paths, files)
        settle(paths, files)
        errors = R.draft_errors(paths)
    if errors:
        print("\n".join(errors))
        print("Nothing recorded: the content has errors.")
        return 1
    waiting = silent(paths, files)
    unknown = [i for i in args.ids if i not in {e["id"] for e in entries(files)}]
    if unknown:
        sys.exit(f"no such sentence: {', '.join(unknown)}")
    # a named one that has its recording is done
    batch = {i: waiting[i] for i in args.ids or waiting if i in waiting}
    drafted = [c for p in R.draft_files(paths) for c in R.read(p)]
    stray = takes.stray(paths, drafted + R.read(paths.released))
    if stray:
        sys.exit(f"picks.json: no line of a clip or sentence has the key {', '.join(stray)}")

    texts = {s.key: s for s in batch.values()}
    wanted = [
        s for s in texts.values() if not takes.of(s.key) or (args.retake and takes.refused(s))
    ]
    asked, credits = R.cost(wanted)
    print(f"{len(batch)} sentences: {len(wanted)} takes to record, {asked}.")
    if args.plan:
        return 0
    if credits > args.limit:
        print(f"Nothing recorded: about {credits} credits is over the limit of {args.limit}.")
        return 1

    studio = make_studio()
    complete, spent = R.fetch(wanted, takes, studio, args.limit)
    held = 0
    for ident, own in batch.items():
        takes.listen(own, studio)
        take = takes.chosen(own)
        if take is None:
            print(f"{ident}: {own.key} {own.text} {R.why_not(takes, own)}")
            held += 1
        elif not release(paths, ident, own, take, studio, takes):
            held += 1

    files, errors = built(paths)
    if not errors:
        write_games(paths, files)
    unjudged = R.check_recordings(paths, studio, takes.reading)
    errors = errors or R.draft_errors(paths)
    print("\n".join([*unjudged, *errors]))
    print(f"{len(batch) - held} sentences recorded, {held} still without audio.")
    print(spent)
    return 1 if held or unjudged or errors or not complete else 0


def run(paths: R.Paths, args: argparse.Namespace, make_studio: Any) -> int:
    if args.plan:
        return record(paths, args, make_studio)
    # the locks of audio_clips.py: the two commands write the same record and takes
    with R.alone(paths.root), R.alone(args.takes):
        return record(paths, args, make_studio)


def arguments(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="audio_sentences.py", allow_abbrev=False)
    parser.add_argument("takes", type=Path, help="folder of the takes, outside the repository")
    parser.add_argument("ids", nargs="*", help="sentences without audio; all when none is named")
    spend = parser.add_mutually_exclusive_group(required=True)
    spend.add_argument("--plan", action="store_true", help="only say what a run would spend")
    spend.add_argument("--limit", type=int, help="the most credits this run may spend")
    parser.add_argument("--retake", action="store_true", help="one more take of a refused one")
    return parser.parse_intermixed_args(argv)


def main(argv: list[str]) -> int:
    args = arguments(argv)

    def studio() -> R.Studio:
        # a run that may spend nothing asks the service for nothing
        key = os.environ.get("ELEVENLABS_API_KEY")
        return R.Studio("" if args.limit == 0 else R.clean_key(key))

    return run(R.Paths(C.ROOT), args, studio)


if __name__ == "__main__":
    utf8_output()
    sys.exit(main(sys.argv[1:]))
