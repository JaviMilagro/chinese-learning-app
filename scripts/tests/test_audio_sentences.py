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
import sentences_build as S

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
    rebuild(paths)
    paths.record.parent.mkdir(parents=True)
    kept = R.read(C.ROOT / "scripts" / "audio" / "checked.json")
    R.write(paths.record, A.render({n: e for n, e in kept.items() if not n.startswith("games/")}))
    monkeypatch.setattr(A, "RECORD", paths.record)
    return paths


def rebuild(paths: R.Paths) -> None:
    files, errors = N.built(paths)
    assert errors == []
    N.write_games(paths, files)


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
        for level in R.LEVELS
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
    assert "14 counted by ElevenLabs and 0 estimated" in capsys.readouterr().out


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
    rebuild(repo)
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
def test_a_name_of_no_sentence_stops_the_run(repo: R.Paths) -> None:
    with pytest.raises(SystemExit, match="no such sentence: hsk1-s-999"):
        run(repo, Studio(), ids=["hsk1-s-999"])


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
def test_a_run_that_may_spend_nothing_needs_no_key(
    repo: R.Paths, monkeypatch: pytest.MonkeyPatch
) -> None:
    keys: list[str] = []

    def studio(key: str) -> Studio:
        keys.append(key)
        return Studio()

    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    monkeypatch.setattr(R, "Studio", studio)
    monkeypatch.setattr("content_check.ROOT", repo.root)
    assert run(repo, Studio(), ids=TWO) == 0  # the takes are bought
    assert N.main([str(repo.root / "takes"), "--limit", "0", *TWO]) == 0
    assert keys == [""]


@pytest.mark.usefixtures("unchecked")
def test_a_run_without_a_key_stops(repo: R.Paths, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    monkeypatch.setattr(C, "ROOT", repo.root)
    with pytest.raises(SystemExit, match="set ELEVENLABS_API_KEY"):
        N.main([str(repo.root / "takes"), "--limit", "1000", *TWO])


def leftover(paths: R.Paths, ident: str) -> None:
    """A recording and a manifest line that no sentence names."""
    N.folder(paths).mkdir(parents=True, exist_ok=True)
    (N.folder(paths) / f"{ident}.mp4").write_bytes(b"old")
    N.write_manifest(paths, N.manifest(paths) | {ident: "他不在家。"})


def test_what_no_sentence_names_is_named_and_removed(repo: R.Paths, capsys: Any) -> None:
    leftover(repo, "hsk1-s-999")
    N.write_manifest(repo, N.manifest(repo) | {TWO[0]: "他不在家。"})  # a line without a file
    record = R.read(repo.record)
    record["games/hsk1-s-999.mp4"] = next(iter(record.values()))
    R.write(repo.record, A.render(record))
    errors = R.draft_errors(repo)
    assert [e.split(":")[0] for e in errors] == [
        f"assets/audio/games/{i}" for i in (TWO[0], "hsk1-s-999")
    ]
    studio = Studio()
    studio.quota = 0  # nothing is recorded: the removal does not wait for it
    assert run(repo, studio, ids=[TWO[0]]) == 1
    assert N.manifest(repo) == {} and list(N.folder(repo).glob("*.mp4")) == []
    assert "games/hsk1-s-999.mp4" not in R.read(repo.record)
    assert R.draft_errors(repo) == [], capsys.readouterr().out


@pytest.mark.usefixtures("unchecked")
def test_an_old_recording_with_a_particle_goes(repo: R.Paths) -> None:
    studio = Studio()
    studio.de = True
    assert run(repo, studio, ids=[WITH_DE]) == 0
    N.write_manifest(repo, {WITH_DE: "他说得很好。"})  # it said something else then
    studio.wrong = {texts(repo)[WITH_DE]}  # and what it says now is not heard as written
    assert run(repo, studio, ids=[WITH_DE]) == 1
    assert audio(repo)[WITH_DE] is None and not (N.folder(repo) / f"{WITH_DE}.mp4").exists()
    errors = A.problems(
        repo.assets / "audio", R.read(repo.record), A.pinyin_reading(), repo.released
    )
    assert not [e for e in errors if WITH_DE in e]


def test_a_run_broken_off_is_finished_by_the_same_command(
    repo: R.Paths, monkeypatch: pytest.MonkeyPatch
) -> None:
    write, calls = N.write_games, []

    def broken(paths: R.Paths, files: dict[int, str]) -> None:
        calls.append(1)
        if len(calls) == 2:  # after the release
            raise KeyboardInterrupt
        write(paths, files)

    monkeypatch.setattr(N, "write_games", broken)
    with pytest.raises(KeyboardInterrupt):
        run(repo, Studio())
    assert audio(repo)[TWO[0]] is None
    studio = Studio()
    assert run(repo, studio) == 0 and studio.said == []
    assert all(audio(repo)[i] for i in TWO)
    assert all(R.read(repo.record)[f"games/{i}.mp4"]["ok"] for i in TWO)


def test_an_emptied_folder_is_recorded_again(repo: R.Paths, capsys: Any) -> None:
    assert run(repo, Studio()) == 0
    shutil.rmtree(N.folder(repo))
    assert run(repo, Studio(), "--plan") == 0
    assert "2 sentences: 0 takes to record" in capsys.readouterr().out
    studio = Studio()
    assert run(repo, studio, "--limit", "0") == 0, capsys.readouterr().out
    assert studio.said == [] and all(audio(repo)[i] for i in TWO)


@pytest.mark.usefixtures("unchecked")
def test_a_stop_at_the_limit_releases_what_has_takes(repo: R.Paths, capsys: Any) -> None:
    said = texts(repo)
    one, two = (R.estimate(said[i]) for i in TWO)
    studio = Studio()
    studio.cost = 2 * one  # twice the estimate, so the next is counted as twice its own
    assert run(repo, studio, "--limit", str(2 * one + 2 * two - 1)) == 1
    out = capsys.readouterr().out
    assert studio.said == [said[TWO[0]]] and "Stopped at 2 of 2" in out
    assert audio(repo)[TWO[0]] and audio(repo)[TWO[1]] is None
    assert f"{TWO[1]}: " in out and "has no take yet" in out
    studio = Studio()
    studio.cost = 2 * one
    (repo.root / "takes").rename(repo.root / "old")
    shutil.rmtree(N.folder(repo))
    assert run(repo, studio, "--limit", str(2 * one + 2 * two)) == 0


@pytest.mark.usefixtures("unchecked")
def test_the_keys_own_limit_releases_what_has_takes(repo: R.Paths, capsys: Any) -> None:
    studio = Studio()
    studio.quota = 1
    assert run(repo, studio) == 1
    assert "quota_exceeded" in capsys.readouterr().out
    assert audio(repo)[TWO[0]] and audio(repo)[TWO[1]] is None


@pytest.mark.usefixtures("unchecked")
def test_what_was_counted_and_what_estimated_is_said(repo: R.Paths, capsys: Any) -> None:
    said = texts(repo)

    class Some(Studio):
        def speak(self, voice: str, text: str) -> bytes:
            self.cost = None if self.said else R.estimate(text)
            return super().speak(voice, text)

    assert run(repo, Some()) == 0
    one, two = (R.estimate(said[i]) for i in TWO)
    last = capsys.readouterr().out.rstrip().splitlines()[-1]
    assert last == f"Credits of this run: {one} counted by ElevenLabs and {two} estimated."


@pytest.mark.usefixtures("unchecked")
def test_a_refused_take_is_not_bought_again_unasked(repo: R.Paths) -> None:
    studio = Studio()
    studio.wrong = {texts(repo)[TWO[0]]}
    assert run(repo, studio) == 1
    said = len(studio.said)
    assert run(repo, studio) == 1 and len(studio.said) == said


@pytest.mark.usefixtures("unchecked")
def test_a_refused_recording_is_retaken(repo: R.Paths) -> None:
    studio = Studio()
    studio.refuse = {TWO[0]}
    assert run(repo, studio) == 1
    studio.refuse = set()
    said = len(studio.said)
    assert run(repo, studio, "--limit", "100", "--retake") == 0
    assert len(studio.said) == said + 1 and audio(repo)[TWO[0]]


@pytest.mark.usefixtures("unchecked")
def test_a_build_with_errors_writes_no_file(repo: R.Paths, monkeypatch: pytest.MonkeyPatch) -> None:
    before = {p: p.read_bytes() for p in (repo.content / "games" / "sentences").iterdir()}
    leftover(repo, "hsk1-s-999")
    monkeypatch.setattr(S, "build", lambda level, *rest: ("[]", ["x: wrong"]))
    studio = Studio()
    assert run(repo, studio) == 1 and studio.said == []
    assert before == {p: p.read_bytes() for p in before}
    assert (N.folder(repo) / "hsk1-s-999.mp4").is_file()


@pytest.mark.usefixtures("unchecked")
def test_a_picked_take_with_no_sound_stops_the_run(repo: R.Paths) -> None:
    text = texts(repo)[TWO[0]]
    studio = Studio()
    studio.silent = {text}
    assert run(repo, studio) == 1
    picks = {R.sentence_key("yun", text): 1}
    (repo.root / "takes" / "picks.json").write_text(json.dumps(picks), encoding="utf-8")
    with pytest.raises(SystemExit, match="has no sound that can be cut"):
        run(repo, studio)
