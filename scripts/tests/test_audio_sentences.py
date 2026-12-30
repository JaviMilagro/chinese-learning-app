"""audio_sentences.py with the stand-in of test_audio_clips.py, over a copy of the repository's
content. Nothing is asked of any service."""

import json
import shutil
from pathlib import Path
from typing import Any

import pytest
from test_audio_clips import Studio, link

import audio_check as A
import audio_clips as R
import audio_sentences as N
import content_check as C

TWO = ["hsk1-s-301", "hsk1-s-302"]
WITH_DE = "hsk1-s-1049"  # 我的同学们都觉得汉字很好看。


@pytest.fixture(autouse=True)
def locks(tmp_path_factory: pytest.TempPathFactory, monkeypatch: pytest.MonkeyPatch) -> None:
    import tempfile

    folder = tmp_path_factory.mktemp("locks")
    monkeypatch.setattr(tempfile, "tempdir", str(folder))
    for name in ("TMPDIR", "TEMP", "TMP"):
        monkeypatch.setenv(name, str(folder))


@pytest.fixture
def repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> R.Paths:
    """The repository as it was before any sentence of the game was recorded."""
    paths = R.Paths(tmp_path / "repo")
    shutil.copytree(C.ROOT / "data" / "content", paths.content)
    shutil.copytree(C.ROOT / "data" / "drafts", paths.drafts)
    shutil.copytree(C.ROOT / "assets", paths.assets, copy_function=link)
    shutil.copytree(C.ROOT / "scripts" / "sentences", paths.root / "scripts" / "sentences")
    shutil.rmtree(N.folder(paths), ignore_errors=True)
    assert N.write_games(paths) == []
    paths.record.parent.mkdir(parents=True)
    kept = R.read(C.ROOT / "scripts" / "audio" / "checked.json")
    R.write(paths.record, A.render({n: e for n, e in kept.items() if not n.startswith("games/")}))
    monkeypatch.setattr(A, "RECORD", paths.record)
    return paths


@pytest.fixture
def unchecked(monkeypatch: pytest.MonkeyPatch) -> None:
    """For the tests that are not about content_check.py, which takes seconds over the content."""
    monkeypatch.setattr(R, "draft_errors", lambda paths: [])


def run(paths: R.Paths, studio: Studio, *options: str, ids: list[str] = TWO) -> int:
    given = options or ("--limit", "1000")
    args = N.arguments([str(paths.root / "takes"), *ids, *given])
    return N.run(paths, args, lambda: studio)


def texts(paths: R.Paths) -> dict[str, str]:
    return {i: s.text for i, s in N.silent(paths, N.built(paths)[0]).items()}


def audio(paths: R.Paths) -> dict[str, str | None]:
    return {
        s["id"]: s["audio"]
        for level in N.LEVELS
        for s in R.read(paths.content / "games" / "sentences" / f"hsk{level}.json")
    }


def test_a_batch_is_recorded_and_released(repo: R.Paths, capsys: Any) -> None:
    said = texts(repo)
    studio = Studio()
    assert run(repo, studio) == 0, capsys.readouterr().out
    assert studio.said == [said[i] for i in TWO]  # as written: no tag
    assert studio.slowed == []  # nor slowed: as the cards' examples are
    voices = {p.name.split(".")[0] for p in (repo.root / "takes").glob("*.mp3")}
    assert voices == {"yun"}
    assert N.manifest(repo) == {i: said[i] for i in TWO}
    assert [audio(repo)[i] for i in TWO] == [f"games/{i}.mp4" for i in TWO]
    record = R.read(repo.record)
    assert all(record[f"games/{i}.mp4"]["ok"] for i in TWO)
    assert R.draft_errors(repo) == []
    assert "2 sentences recorded, 0 still without audio." in capsys.readouterr().out
    assert not set(TWO) & set(texts(repo))


def test_a_plan_asks_and_writes_nothing(repo: R.Paths, capsys: Any) -> None:
    def never() -> Any:
        raise AssertionError("a plan needs no studio")

    said = [texts(repo)[i] for i in TWO]
    args = N.arguments([str(repo.root / "takes"), "--plan", *TWO])
    assert N.run(repo, args, never) == 0
    out = capsys.readouterr().out
    characters, credits = sum(map(len, said)), sum(map(R.estimate, said))
    assert f"2 takes to record, {characters} characters, about {credits} credits." in out
    assert not (repo.root / "takes").exists() and not N.folder(repo).exists()


@pytest.mark.usefixtures("unchecked")
def test_a_batch_over_the_limit_records_nothing(repo: R.Paths, capsys: Any) -> None:
    credits = sum(R.estimate(texts(repo)[i]) for i in TWO)
    studio = Studio()
    assert run(repo, studio, "--limit", str(credits - 1)) == 1
    assert studio.said == [] and "over the limit" in capsys.readouterr().out
    assert run(repo, studio, "--limit", str(credits)) == 0


@pytest.mark.usefixtures("unchecked")
def test_a_run_stops_when_the_service_counts_more(repo: R.Paths, capsys: Any) -> None:
    credits = sum(R.estimate(texts(repo)[i]) for i in TWO)
    studio = Studio()
    studio.cost = credits  # the first request took all
    assert run(repo, studio, "--limit", str(credits)) == 1
    assert len(studio.said) == 1 and "Stopped at 2 of 2" in capsys.readouterr().out
    again = Studio()
    assert run(repo, again) == 0 and len(again.said) == 1  # the saved take is not bought again


@pytest.mark.usefixtures("unchecked")
def test_what_the_service_counted_is_said(repo: R.Paths, capsys: Any) -> None:
    studio = Studio()
    studio.cost = 7
    assert run(repo, studio) == 0
    assert "ElevenLabs counted 14 credits" in capsys.readouterr().out


@pytest.mark.usefixtures("unchecked")
def test_a_take_not_heard_leaves_the_sentence_silent(repo: R.Paths, capsys: Any) -> None:
    wrong = texts(repo)[TWO[1]]
    studio = Studio()
    studio.wrong = {wrong}
    assert run(repo, studio) == 1
    assert f"{TWO[1]}: " in capsys.readouterr().out
    assert audio(repo)[TWO[0]] and audio(repo)[TWO[1]] is None
    one = [TWO[1]]
    assert run(repo, studio, "--limit", "0", "--retake", ids=one) == 1
    assert run(repo, studio, "--limit", "100", "--retake", ids=one) == 0
    assert studio.said[2:] == [wrong] and audio(repo)[TWO[1]]


@pytest.mark.usefixtures("unchecked")
def test_a_recording_not_heard_is_not_released(repo: R.Paths, capsys: Any) -> None:
    studio = Studio()
    studio.refuse = {TWO[0]}
    for ids in (TWO, TWO[:1]):  # and the next command does not pass it
        assert run(repo, studio, ids=ids) == 1
        assert audio(repo)[TWO[0]] is None and TWO[0] not in N.manifest(repo)
        assert not (N.folder(repo) / f"{TWO[0]}.mp4").exists()
    assert "the recording of" in capsys.readouterr().out


@pytest.mark.usefixtures("unchecked")
def test_a_pick_releases_and_still_wants_a_note(repo: R.Paths, capsys: Any) -> None:
    wrong = texts(repo)[TWO[0]]
    studio = Studio()
    studio.wrong = {wrong}
    assert run(repo, studio) == 1
    picks = {R.sentence_key("yun", wrong): 1}
    (repo.root / "takes" / "picks.json").write_text(json.dumps(picks), encoding="utf-8")
    # released, and audio_check.py still asks for the note written by hand
    assert run(repo, studio, "--limit", "0", ids=[TWO[0]]) == 1
    assert audio(repo)[TWO[0]] and "add a note" in capsys.readouterr().out


@pytest.mark.usefixtures("unchecked")
def test_a_particle_heard_as_de_is_recorded_and_vouched_for(repo: R.Paths, capsys: Any) -> None:
    studio = Studio()
    studio.de = True
    assert run(repo, studio, ids=[WITH_DE]) == 0, capsys.readouterr().out
    name = f"games/{WITH_DE}.mp4"
    record = R.read(repo.record)
    assert record[name]["ok"] and "的" in record[name]["whisper"]
    errors = A.problems(repo.assets / "audio", record, A.pinyin_reading(), repo.released)
    assert not [e for e in errors if WITH_DE in e]


@pytest.mark.usefixtures("unchecked")
def test_a_changed_sentence_is_recorded_again(repo: R.Paths) -> None:
    now = texts(repo)[TWO[0]]
    assert run(repo, Studio()) == 0
    manifest = N.folder(repo) / "manifest.json"
    old = N.manifest(repo) | {TWO[0]: "他不在家。"}  # it said something else then
    manifest.write_text(json.dumps(old, ensure_ascii=False), encoding="utf-8")
    assert N.write_games(repo) == []
    assert audio(repo)[TWO[0]] is None and audio(repo)[TWO[1]]
    studio = Studio()
    assert run(repo, studio, "--limit", "0", ids=[TWO[0]]) == 0 and studio.said == []
    assert audio(repo)[TWO[0]] and N.manifest(repo)[TWO[0]] == now


@pytest.mark.usefixtures("unchecked")
def test_what_a_stopped_release_left_is_removed(repo: R.Paths) -> None:
    N.folder(repo).mkdir(parents=True)
    (N.folder(repo) / f"{TWO[0]}.mp4").write_bytes(b"half")
    studio = Studio()
    studio.wrong = {texts(repo)[TWO[0]]}
    assert run(repo, studio) == 1
    assert not (N.folder(repo) / f"{TWO[0]}.mp4").exists()


@pytest.mark.usefixtures("unchecked")
def test_the_pace_is_one_setting(repo: R.Paths, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(N, "PACE", 100)
    studio = Studio()
    assert run(repo, studio) == 0
    assert len(studio.slowed) == 2


def test_content_with_an_error_is_not_recorded(repo: R.Paths, monkeypatch: Any) -> None:
    monkeypatch.setattr(R, "draft_errors", lambda paths: ["x: wrong"])
    studio = Studio()
    assert run(repo, studio) == 1 and studio.said == []


@pytest.mark.usefixtures("unchecked")
def test_a_sentence_with_a_recording_cannot_be_named(repo: R.Paths) -> None:
    with pytest.raises(SystemExit, match="no sentence without a recording: hsk1-s-001"):
        run(repo, Studio(), ids=["hsk1-s-001"])


@pytest.mark.usefixtures("unchecked")
def test_the_picks_of_both_commands_share_the_folder(repo: R.Paths) -> None:
    takes = repo.root / "takes"
    takes.mkdir()
    sentence = R.sentence_key("yun", texts(repo)[TWO[0]])
    line = next(iter(R.of_batch(R.read(repo.released)[-1:])))
    (takes / "picks.json").write_text(json.dumps({line: 1}), encoding="utf-8")
    assert run(repo, Studio(), "--plan") == 0
    paths_takes = R.Takes(takes, A.pinyin_reading())
    paths_takes.picks = {sentence: 1}
    assert paths_takes.stray(repo, []) == []  # as audio_clips.py asks
    paths_takes.picks = {"yun.00000000": 1}
    assert paths_takes.stray(repo, []) == ["yun.00000000"]
    (takes / "picks.json").write_text('{"yun.00000000": 1}', encoding="utf-8")
    with pytest.raises(SystemExit, match="picks.json"):
        run(repo, Studio(), "--plan")


@pytest.mark.parametrize("held", ["takes", "root"])
def test_a_second_run_stops_at_once(repo: R.Paths, held: str) -> None:
    folder = repo.root / "takes" if held == "takes" else repo.root
    folder.mkdir(exist_ok=True)
    studio = Studio()
    with R.alone(folder), pytest.raises(SystemExit, match="another run"):
        run(repo, studio)
    assert studio.said == []


@pytest.mark.usefixtures("unchecked")
def test_a_run_without_a_key_stops(repo: R.Paths, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    monkeypatch.setattr(C, "ROOT", repo.root)
    with pytest.raises(SystemExit, match="set ELEVENLABS_API_KEY"):
        N.main([str(repo.root / "takes"), "--limit", "1000", *TWO])
