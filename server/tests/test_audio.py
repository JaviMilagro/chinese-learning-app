"""docs/contracts/api.md, HSK Speaking: a recording is measured by its sound, not by what its file says."""

from pathlib import Path

import pytest

from app.services.audio import UNREAD_BYTES, seconds
from tests.audio import TOC, element, webm

RECORDINGS = Path(__file__).parent / "recordings"


def test_what_a_real_browser_records_is_measured() -> None:
    assert 2.3 < seconds((RECORDINGS / "chromium.webm").read_bytes()) < 2.7


def test_the_length_is_counted_from_the_sound() -> None:
    assert seconds(webm(200)) == pytest.approx(200, abs=0.1)


def test_a_recording_as_firefox_numbers_its_track_is_measured() -> None:
    assert seconds(webm(2, number=2)) == pytest.approx(2)


def cluster_at(milliseconds: int) -> bytes:
    block = element("a3", b"\x81\0\0\x80" + TOC)
    return element("1f43b675", element("e7", milliseconds.to_bytes(4, "big")) + block)


def test_a_pause_between_blocks_counts() -> None:
    assert seconds(webm(1) + cluster_at(600_000)) > 600


HIDDEN = bytes(UNREAD_BYTES + 1)


def block(flags: int = 0x80, packet: bytes = TOC, track: int = 1) -> bytes:
    body = bytes([0x80 | track, 0, 0, flags]) + packet
    return element("1f43b675", element("a3", body))


# Files that a decoder may play longer than they would be counted, or that cannot be followed to their end.
@pytest.mark.parametrize(
    "audio",
    [
        pytest.param(b"", id="nothing"),
        pytest.param(b"not a recording at all", id="no-webm"),
        pytest.param(webm()[:-3], id="cut"),
        pytest.param(webm() + b"\0\0\0", id="trailing"),
        pytest.param(webm(codec=b"A_VORBIS"), id="another-codec"),
        pytest.param(webm(extra=element("ec", HIDDEN)), id="hidden"),
        # An EBML integer of 200 bytes.
        pytest.param(webm(extra=element("e7", b"\xff" * 200)), id="integer-too-long"),
        pytest.param(webm(extra=element("ae", element("86", b"A_OPUS"))), id="two-codecs"),
        pytest.param(webm(extra=element("ae", element("d7", b"\2"))), id="two-track-numbers"),
        pytest.param(webm() + block(track=2), id="another-track"),
        pytest.param(webm(number=2) + block(track=1), id="not-the-declared-track"),
        pytest.param(webm() + block(flags=0x82), id="laced"),
        pytest.param(webm() + block(packet=bytes([TOC[0] | 3, 7])), id="packet-over-120-ms"),
        pytest.param(webm(extra=element("1941a469", b"")), id="unknown-element"),
    ],
)
def test_only_what_a_recorder_writes_is_taken(audio: bytes) -> None:
    with pytest.raises(ValueError):
        seconds(audio)
