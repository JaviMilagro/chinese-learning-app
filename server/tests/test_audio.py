"""docs/contracts/api.md, HSK Speaking: a recording is measured by its sound, not by what its file says."""

from pathlib import Path

import pytest

from app.services.audio import MOST_PACKETS, UNREAD_BYTES, seconds
from tests.audio import FTYP, TOC, box, element, esds, fragment, moov, mp4, ogg, page, sample_entry, webm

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


def block(flags: int = 0x80, packet: bytes = TOC, track: int = 1) -> bytes:
    body = bytes([0x80 | track, 0, 0, flags]) + packet
    return element("1f43b675", element("a3", body))


AAC = sample_entry(b"mp4a", esds())
OPUS = sample_entry(b"Opus", box(b"dOps", bytes(11)))
FRAMES = [bytes(4)] * 10


def made(entry: bytes = AAC, fragments: bytes = fragment(FRAMES), tables: bytes = b"", beside: bytes = b"") -> bytes:
    return FTYP + moov(entry, tables, beside) + fragments


def tracked(*sizes: int) -> bytes:
    """A fragment whose trun is written by hand: flags, then the count, then whatever follows."""
    flags, count, *rest = sizes
    trun = box(b"trun", flags.to_bytes(4, "big") + count.to_bytes(4, "big") + bytes(rest))
    return box(b"moof", box(b"traf", box(b"tfhd", bytes(8)) + trun)) + box(b"mdat", b"")


def test_what_is_made_by_hand_is_measured() -> None:
    assert seconds(made(fragments=retracked(0x301)), "audio/mp4") == seconds(made(), "audio/mp4")
    assert seconds(made(), "audio/mp4") == pytest.approx(10 * 1024 / 48000)
    assert seconds(made(OPUS, fragment([TOC] * 10)), "audio/mp4") == pytest.approx(0.2)
    assert seconds(webm(1) + block(), "audio/webm") > 1


SOUND = box(b"mdat", bytes(40))
SETTINGS = esds()


def lengthened(audio: bytes) -> bytes:
    """Its last box, the mdat of 40 bytes, says it is longer than what there is of it."""
    return audio[: -len(SOUND)] + (len(SOUND) + 1).to_bytes(4, "big") + audio[-len(SOUND) + 4 :]


def retracked(flags: int, after: bytes = b"") -> bytes:
    """The fragment of FRAMES with its trun's flags replaced, and `after` added at the trun's end."""
    entries = b"".join((len(frame)).to_bytes(4, "big") * 2 for frame in FRAMES)

    def moof(offset: int) -> bytes:
        trun = flags.to_bytes(4, "big") + len(FRAMES).to_bytes(4, "big") + offset.to_bytes(4, "big")
        # Durations and sizes of 4, or one of the two alone.
        entry = entries if flags & 0x300 == 0x300 else entries[: len(entries) // 2]
        return box(b"moof", box(b"traf", box(b"tfhd", bytes(8)) + box(b"trun", trun + entry + after)))

    return moof(len(moof(0)) + 8) + SOUND


def stream(*packets: bytes, serial: bytes = b"ser1") -> bytes:
    return b"".join(page([packet], serial) for packet in (b"OpusHead", b"OpusTags", *packets))


def unfinished() -> bytes:
    """A page whose only packet is not ended on it: one lace of 255 bytes."""
    whole = page([TOC + bytes(254)])
    return whole[:26] + bytes([1, 255]) + whole[29:]


# Files that a decoder may play longer than they would be counted, or that cost too much to count.
@pytest.mark.parametrize(
    "audio, media_type",
    [
        # Runs that claim 100,000 samples each and hold none.
        pytest.param(made(fragments=tracked(0, 100_000) * 500), "audio/mp4", id="samples-claimed-not-held"),
        pytest.param(made(fragments=tracked(0x201, 100_000)), "audio/mp4", id="more-samples-than-the-run-holds"),
        pytest.param(
            made(OPUS, fragment([TOC] * (MOST_PACKETS // 2 + 1)) * 2), "audio/mp4", id="more-samples-than-95-s-hold"
        ),
        # The sound a decoder reads lies elsewhere than the sound counted.
        pytest.param(made(fragments=fragment(FRAMES, offset=8)), "audio/mp4", id="samples-elsewhere"),
        pytest.param(
            made(tables=box(b"stts", bytes(8)) + box(b"stco", bytes(7) + b"\1" + bytes(4))),
            "audio/mp4",
            id="samples-listed-in-the-moov",
        ),
        pytest.param(made(tables=box(b"stsz", bytes(12)) * 5000), "audio/mp4", id="many-tables"),
        pytest.param(made(fragments=fragment(FRAMES) + box(b"mdat", bytes(40))), "audio/mp4", id="sound-unlisted"),
        # A second set of decoder's settings, of 96 kHz, would halve what each frame is counted for.
        pytest.param(made(sample_entry(b"mp4a", box(b"free", esds(0)) + esds())), "audio/mp4", id="settings-hidden"),
        pytest.param(made(sample_entry(b"mp4a", esds() + esds(0))), "audio/mp4", id="settings-twice"),
        pytest.param(made(beside=box(b"udta", esds(0))), "audio/mp4", id="settings-outside-the-entry"),
        # Settings with more fields before the decoder's, which would be read in the wrong place.
        pytest.param(made().replace(bytes([0, 1, 0, 4]), bytes([0, 1, 0x80, 4])), "audio/mp4", id="settings-flagged"),
        pytest.param(made(AAC.replace(bytes(10), bytes(9) + b"\1", 1)), "audio/mp4", id="another-entry-version"),
        pytest.param(made().replace(b"tfhd" + bytes(4), b"tfhd" + bytes([0, 0, 0, 1])), "audio/mp4", id="another-base"),
        pytest.param(made(fragments=retracked(0x101)), "audio/mp4", id="no-sizes"),
        pytest.param(made(fragments=retracked(0x300)), "audio/mp4", id="no-offset"),
        pytest.param(made(fragments=retracked(0x301, bytes(4))), "audio/mp4", id="a-run-with-more-in-it"),
        pytest.param(made(fragments=fragment(FRAMES)[:-48] + box(b"mdat", bytes(80))), "audio/mp4", id="more-sound"),
        pytest.param(lengthened(made()), "audio/mp4", id="a-box-longer-than-the-file"),
        pytest.param(made().replace(b"ftyp", b"free", 1), "audio/mp4", id="no-ftyp"),
        pytest.param(made().replace(b"mdat", b"free"), "audio/mp4", id="sound-not-in-an-mdat"),
        pytest.param(made()[: -len(SOUND)], "audio/mp4", id="a-moof-alone"),
        pytest.param(webm(extra=element("ae", element("d7", b"\2"))), "audio/webm", id="another-track-declared"),
        pytest.param(made(beside=box(b"trak", b"")), "audio/mp4", id="two-mp4-tracks"),
        pytest.param(made(fragments=fragment(FRAMES) + box(b"free", b"")), "audio/mp4", id="unknown-mp4-box"),
        pytest.param(made(sample_entry(b"alac", b"")), "audio/mp4", id="another-mp4-codec"),
        pytest.param(made().replace(bytes([0x11, 0x88]), bytes([0x09, 0x88])), "audio/mp4", id="another-aac-kind"),
        pytest.param(made(sample_entry(b"mp4a", esds(13))), "audio/mp4", id="no-such-aac-rate"),
        # An EBML integer of 200 bytes.
        pytest.param(webm(extra=element("e7", b"\xff" * 200)), "audio/webm", id="integer-too-long"),
        pytest.param(webm(extra=element("ae", element("86", b"A_OPUS"))), "audio/webm", id="two-webm-tracks"),
        pytest.param(webm() + block(track=2), "audio/webm", id="another-track-number"),
        pytest.param(webm() + block(flags=0x82), "audio/webm", id="laced"),
        pytest.param(webm() + block(packet=bytes([TOC[0] | 3, 7])), "audio/webm", id="packet-over-120-ms"),
        pytest.param(webm(extra=element("1941a469", b"")), "audio/webm", id="unknown-webm-element"),
        pytest.param(stream(TOC) + page([TOC], b"ser2"), "audio/ogg", id="two-ogg-streams"),
        pytest.param(stream(TOC) + unfinished(), "audio/ogg", id="unfinished-packet"),
        # A decoder drops what was begun and reads the next page alone, as more packets than one.
        pytest.param(stream(TOC) + unfinished() + page([TOC]), "audio/ogg", id="packet-not-carried-on"),
        pytest.param(page([b"OpusHead"]) + page([b"OpusTags" + HIDDEN]) + page([TOC]), "audio/ogg", id="hidden-in-ogg"),
    ],
)
def test_only_what_a_recorder_writes_is_taken(audio: bytes, media_type: str) -> None:
    with pytest.raises(ValueError):
        seconds(audio, media_type)
