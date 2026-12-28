"""docs/contracts/api.md, HSK Speaking: a recording is measured by its sound, and only that sound is sent on."""

from pathlib import Path

import pytest

from app.services.audio import remade
from tests.audio import TOC, element, packets, times, walk, webm

RECORDINGS = Path(__file__).parent / "recordings"
UNKNOWN = bytes.fromhex("01ffffffffffffff")


def seconds(audio: bytes) -> float:
    return remade(audio)[0]


def block(packet: bytes = TOC, flags: int = 0x80) -> bytes:
    return element("a3", bytes([0x81, 0, 0, flags]) + packet)


def cluster(packet: bytes = TOC, flags: int = 0x80, milliseconds: int = 0) -> bytes:
    return element("1f43b675", element("e7", milliseconds.to_bytes(4, "big")) + block(packet, flags))


def lying_cluster(inside: bytes) -> bytes:
    """A cluster that says it ends after its time, and then holds a block whose packet is `inside`. A decoder that
    believes the size looks for the next cluster and finds those in the packet."""
    time = element("e7", bytes(4))
    return bytes.fromhex("1f43b675") + (len(time) + 1 | 1 << 56).to_bytes(8, "big") + time + block(TOC + inside)


def test_what_a_real_browser_records_is_measured_and_sent_as_it_was() -> None:
    upload = (RECORDINGS / "chromium.webm").read_bytes()
    length, sent = remade(upload)
    assert 2.3 < length < 2.7
    # Every packet the recorder made, whole and in order.
    assert b"".join(packets(sent)) and all(packet in upload for packet in packets(sent))
    assert remade(sent) == (length, sent)


# The length of one frame by the packet's configuration, 0 to 31 (RFC 6716, Table 2), in milliseconds.
FRAMES = [10, 20, 40, 60] * 3 + [10, 20] * 2 + [2.5, 5, 10, 20] * 4


@pytest.mark.parametrize("code", [0, 1, 2, 3])
@pytest.mark.parametrize("config", range(32))
def test_a_packet_of_every_kind_counts_its_length(config: int, code: int) -> None:
    frame = FRAMES[config]
    # Code 3 says how many: three, where 120 ms have the room for them.
    said = 3 if 3 * frame <= 120 else 1
    frames = (1, 2, 2, said)[code]
    packet = bytes([config << 3 | code, *([said] if code == 3 else [])])
    assert seconds(webm(0) + cluster(packet)) == pytest.approx(frames * frame / 1000)


def test_a_packet_in_a_block_group_is_counted_and_sent() -> None:
    grouped = element("a0", element("a1", b"\x81\0\0\0" + TOC))
    length, sent = remade(webm(1) + element("1f43b675", element("e7", bytes(4)) + grouped))
    assert length == pytest.approx(1.02)
    assert len(packets(sent)) == 51


def test_the_length_is_counted_from_the_sound() -> None:
    length, sent = remade(webm(200))
    assert length == pytest.approx(200)
    assert len(packets(sent)) == 10_000


def test_a_recording_as_firefox_numbers_its_track_is_measured() -> None:
    assert seconds(webm(2, number=2)) == pytest.approx(2)


def test_a_pause_is_not_in_what_is_sent() -> None:
    length, sent = remade(webm(1) + cluster(milliseconds=600_000))
    assert length == pytest.approx(1.02)
    assert times(sent) == list(range(0, 1001, 20))


def test_blocks_hidden_from_the_count_are_hidden_from_the_provider() -> None:
    # 80 blocks of 120 ms, in little enough for one packet: 9.6 s that the count does not see, 700 times over.
    unheard = element("1f43b675", element("e7", bytes(4)) + block(bytes([TOC[0] | 3, 6])) * 80)
    upload = webm(0) + lying_cluster(unheard) * 700
    assert len(upload) < 1_000_000 and len(unheard) < 1275
    length, sent = remade(upload)
    assert length == pytest.approx(14)
    # What is sent holds what was counted and nothing a decoder can take for more: the rest is padding in a packet.
    assert packets(sent) == [TOC + unheard] * 700
    assert times(sent) == list(range(0, 14_000, 20))


def test_a_packet_too_big_for_its_frames_is_refused() -> None:
    # An honest second and then 400 whole clusters in the packet of one frame.
    with pytest.raises(ValueError):
        remade(webm() + lying_cluster(cluster() * 400))
    assert seconds(webm(0) + cluster(TOC + bytes(1278))) == pytest.approx(0.02)


def test_two_channels_are_said_in_what_is_sent() -> None:
    def channels(audio: bytes) -> int:
        header = dict(walk(remade(audio)[1]))[0x63A2]
        assert header.startswith(b"OpusHead")
        return header[9]

    assert channels(webm()) == 1
    assert channels(webm() + cluster(bytes([TOC[0] | 4]))) == 2


@pytest.mark.parametrize(
    "audio",
    [
        pytest.param(b"", id="nothing"),
        pytest.param(b"not a recording at all", id="no-webm"),
        pytest.param(webm()[12:], id="no-ebml-header"),
        pytest.param(webm(size=2000)[:-3], id="cut"),
        pytest.param(webm() + element("a3", b"\x81"), id="block-too-short"),
        pytest.param(webm() + bytes.fromhex("a3"), id="cut-before-a-size"),
        pytest.param(webm() + bytes.fromhex("1f43b67540"), id="cut-in-a-size"),
        pytest.param(webm() + bytes.fromhex("ec") + bytes(9), id="number-of-nine-bytes"),
        pytest.param(webm() + b"\0\0\0", id="trailing"),
        pytest.param(webm(0), id="no-packet"),
        pytest.param(webm(codec=b"A_VORBIS"), id="another-codec"),
        pytest.param(webm(extra=element("ae", element("86", b"A_OPUS"))), id="two-codecs"),
        pytest.param(webm() + bytes.fromhex("a3") + UNKNOWN + b"\x81\0\0\x80" + TOC + b"\0", id="size-unknown"),
        pytest.param(
            (RECORDINGS / "chromium.webm").read_bytes() + bytes.fromhex("ec") + UNKNOWN + b"\x80",
            id="size-unknown-and-passed-over",
        ),
        pytest.param(webm() + cluster(flags=0x82), id="laced"),
        pytest.param(webm() + cluster(b""), id="no-first-byte"),
        pytest.param(webm() + cluster(bytes([TOC[0] | 3])), id="no-frame-count"),
        pytest.param(webm() + cluster(bytes([TOC[0] | 3, 0])), id="no-frame"),
        pytest.param(webm() + cluster(bytes([TOC[0] | 3, 7])), id="packet-over-120-ms"),
        pytest.param(webm() + cluster(TOC + bytes(1279)), id="packet-over-its-bytes"),
    ],
)
def test_what_cannot_be_measured_is_refused(audio: bytes) -> None:
    with pytest.raises(ValueError):
        remade(audio)
