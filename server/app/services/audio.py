"""How long a recording lasts, counted from the audio itself (docs/contracts/api.md, HSK Speaking).

The transcription is paid by the second, and a header can say anything, so what a file says of its own length is not
read: every Opus packet tells how long it plays. The one format taken is the one every browser's recorder can make,
Opus in WebM, in the shape they write it: one track, one packet to a block. Anything that cannot be followed to its
last byte is refused (ValueError).

https://www.rfc-editor.org/rfc/rfc6716#section-3.1 (Opus) and rfc8794 (EBML, WebM).
"""

import struct

# What a browser's recorder puts beside its sound, many times over. More than this could hide sound from the count.
UNREAD_BYTES = 10_000


def seconds(audio: bytes) -> float:
    try:
        return _webm(audio)
    except (IndexError, struct.error) as error:
        raise ValueError("cut off or broken") from error


def _require(held: bool) -> None:
    if not held:
        raise ValueError("not a recording that can be measured")


def _opus(packet: bytes) -> float:
    config, code = packet[0] >> 3, packet[0] & 3
    frame: float
    if config < 12:
        frame = (10, 20, 40, 60)[config % 4]
    elif config < 16:
        frame = (10, 20)[config % 2]
    else:
        frame = (2.5, 5, 10, 20)[config % 4]
    frames = (1, 2, 2, packet[1] & 63 if code == 3 else 0)[code]
    _require(0 < frames * frame <= 120)
    return frames * frame / 1000


# -- WebM -------------------------------------------------------------------------------------------------------------

# Read through, element by element, whatever size they declare: Segment, Info, Tracks, TrackEntry, Cluster, BlockGroup.
OPENED = {0x18538067, 0x1549A966, 0x1654AE6B, 0xAE, 0x1F43B675, 0xA0}
TIMECODE_SCALE, TRACK_NUMBER, CODEC, TIMECODE, SIMPLE_BLOCK, BLOCK = 0x2AD7B1, 0xD7, 0x86, 0xE7, 0xA3, 0xA1
# Skipped: the EBML header, SeekHead, Cues, Tags, Void, and what a track, a cluster and a block group say beside.
SKIPPED = {0x1A45DFA3, 0x114D9B74, 0x1C53BB6B, 0x1254C367, 0xEC, 0xBF, 0x4489, 0x4461, 0x4D80, 0x5741, 0x7BA9}
SKIPPED |= {0x73A4, 0x73C5, 0x83, 0x9C, 0x22B59C, 0x63A2, 0xE1, 0x56AA, 0x56BB, 0xB9, 0x88, 0x55AA, 0x23E383}
SKIPPED |= {0x536E, 0xAB, 0xA7, 0x9B, 0x75A2, 0xFB, 0x55EE, 0x258688}


def _number(data: bytes, at: int, marked: bool) -> tuple[int, int]:
    """An EBML variable-length number and where it ends; -1 for a size that is not known."""
    length = 9 - data[at].bit_length()
    _require(1 <= length <= 8 and at + length <= len(data))
    value = int.from_bytes(data[at : at + length], "big")
    if marked:
        return value, at + length
    value &= (1 << (7 * length)) - 1
    return (-1 if value == (1 << (7 * length)) - 1 else value), at + length


def _webm(data: bytes) -> float:
    _require(data[:4] == bytes.fromhex("1a45dfa3"))
    at = unread = 0
    scale, cluster, played = 1_000_000, 0, 0.0
    starts: list[float] = []
    ends: list[float] = []
    codecs: list[bytes] = []
    # The number of the one track, which Chromium makes 1 and Firefox 2, and those its blocks name.
    numbers: list[int] = []
    named: set[int] = set()
    while at < len(data):
        element, at = _number(data, at, marked=True)
        size, at = _number(data, at, marked=False)
        if element in OPENED:
            continue
        _require(0 <= size <= len(data) - at)
        body, at = data[at : at + size], at + size
        if element in (SIMPLE_BLOCK, BLOCK):
            track, head = _number(body, 0, marked=False)
            relative, flags = struct.unpack_from(">hB", body, head)
            # One packet to a block: a recorder laces none.
            _require(not flags & 0x06)
            named.add(track)
            length = _opus(body[head + 3 :])
            played += length
            starts.append((cluster + relative) * scale / 1e9)
            ends.append(starts[-1] + length)
        elif element in (TIMECODE, TIMECODE_SCALE, TRACK_NUMBER):
            # An EBML integer has at most 8 bytes.
            _require(len(body) <= 8)
            value = int.from_bytes(body, "big")
            if element == TIMECODE:
                cluster = value
            elif element == TIMECODE_SCALE:
                scale = value
            else:
                numbers.append(value)
        elif element == CODEC:
            codecs.append(body)
        else:
            _require(element in SKIPPED)
            unread += size
    _require(codecs == [b"A_OPUS"] and len(numbers) == 1 and named == set(numbers) and unread <= UNREAD_BYTES)
    # A pause between two blocks may be heard as silence, so the time they span counts too.
    return max(played, max(ends) - min(starts))
