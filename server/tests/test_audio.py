"""docs/contracts/api.md, HSK Speaking: a recording is measured by its sound, not by what its file says."""

from pathlib import Path

import pytest

from app.services.audio import UNREAD_BYTES, seconds
from tests.audio import TOC, box, element, mp4, ogg, webm

RECORDINGS = Path(__file__).parent / "recordings"


@pytest.mark.parametrize(
    "name, media_type",
    [("chromium.webm", "audio/webm"), ("chromium-opus.mp4", "audio/mp4"), ("edge-aac.mp4", "audio/mp4")],
)
def test_what_a_real_browser_records_is_measured(name: str, media_type: str) -> None:
    assert 2.3 < seconds((RECORDINGS / name).read_bytes(), media_type) < 2.7


@pytest.mark.parametrize("made, media_type", [(webm, "audio/webm"), (ogg, "audio/ogg"), (mp4, "audio/mp4")])
def test_the_length_is_counted_from_the_sound(made: object, media_type: str) -> None:
    assert seconds(made(200), media_type) == pytest.approx(200, abs=0.1)  # type: ignore[operator]


def test_what_a_header_claims_is_not_read() -> None:
    assert seconds(mp4(200, claimed=1), "audio/mp4") == pytest.approx(200, abs=0.1)


def cluster_at(milliseconds: int) -> bytes:
    block = element("a3", b"\x81\0\0\x80" + TOC)
    return element("1f43b675", element("e7", milliseconds.to_bytes(4, "big")) + block)


def test_a_pause_between_blocks_counts() -> None:
    assert seconds(webm(1) + cluster_at(600_000), "audio/webm") > 600


HIDDEN = bytes(UNREAD_BYTES + 1)


@pytest.mark.parametrize(
    "audio, media_type",
    [
        pytest.param(b"", "audio/webm", id="nothing"),
        pytest.param(b"not a recording at all", "audio/webm", id="no-webm"),
        pytest.param(b"not a recording at all", "audio/ogg", id="no-ogg"),
        pytest.param(b"not a recording at all", "audio/mp4", id="no-mp4"),
        pytest.param(webm()[:-3], "audio/webm", id="cut-webm"),
        pytest.param(ogg()[:-3], "audio/ogg", id="cut-ogg"),
        pytest.param(mp4()[:-3], "audio/mp4", id="cut-mp4"),
        pytest.param(webm() + b"\0\0\0", "audio/webm", id="trailing-webm"),
        pytest.param(ogg() + bytes(40), "audio/ogg", id="trailing-ogg"),
        pytest.param(webm(codec=b"A_VORBIS"), "audio/webm", id="another-codec"),
        pytest.param(webm(extra=element("ec", HIDDEN)), "audio/webm", id="hidden-in-webm"),
        pytest.param(mp4() + box(b"free", HIDDEN), "audio/mp4", id="hidden-in-mp4"),
        pytest.param(mp4() + box(b"mdat", bytes(5000)), "audio/mp4", id="sound-no-sample-lists"),
        pytest.param(mp4(packed=2000), "audio/mp4", id="a-frame-too-large-to-be-one"),
    ],
)
def test_what_cannot_be_followed_to_its_end_is_refused(audio: bytes, media_type: str) -> None:
    with pytest.raises(ValueError):
        seconds(audio, media_type)
