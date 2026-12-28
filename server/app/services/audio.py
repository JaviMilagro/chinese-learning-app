"""A recording's Opus packets, counted and put in a file of the server's own (docs/contracts/api.md, HSK Speaking).

The transcription is paid by the second, so the uploaded file is never sent on: nothing says a decoder reads its
structure as it is read here. Its packets are taken out, each of which tells how long it plays, and the file that goes
to the provider holds those and nothing else. What the upload says of its own length, or of its times, is not read.

The one format taken is the one every browser's recorder can make, Opus in WebM. What cannot be followed to its last
byte is refused (ValueError).

https://www.rfc-editor.org/rfc/rfc6716#section-3 (Opus) and rfc8794 (EBML, WebM).
"""

import struct


def remade(audio: bytes) -> tuple[float, bytes]:
    """How long the recording plays, in seconds, and the file to send in its place."""
    try:
        packets = _packets(audio)
    except IndexError as error:
        raise ValueError("cut off or broken") from error
    lengths = [_length(packet) for packet in packets]
    return sum(lengths) / 1000, _webm(packets, lengths)


def _require(held: bool) -> None:
    if not held:
        raise ValueError("not a recording that can be measured")


def _length(packet: bytes) -> float:
    """In milliseconds."""
    _require(len(packet) > 0)
    config, code = packet[0] >> 3, packet[0] & 3
    frame: float
    if config < 12:
        frame = (10, 20, 40, 60)[config % 4]
    elif config < 16:
        frame = (10, 20)[config % 2]
    else:
        frame = (2.5, 5, 10, 20)[config % 4]
    _require(code != 3 or len(packet) > 1)
    frames = (1, 2, 2, packet[1] & 63 if code == 3 else 0)[code]
    # A frame has at most 1,275 bytes, and 2 more may say how long it is.
    _require(0 < frames * frame <= 120 and len(packet) <= 2 + frames * 1277)
    return frames * frame


# -- Reading ----------------------------------------------------------------------------------------------------------

# Read through, whatever size they declare: Segment, Tracks, TrackEntry, Cluster, BlockGroup. Every other element is
# passed over by its size.
OPENED = {0x18538067, 0x1654AE6B, 0xAE, 0x1F43B675, 0xA0}
CODEC, SIMPLE_BLOCK, BLOCK = 0x86, 0xA3, 0xA1


def _number(data: bytes, at: int, marked: bool) -> tuple[int, int]:
    """An EBML variable-length number and where it ends; -1 for a size that is not known."""
    length = 9 - data[at].bit_length()
    _require(1 <= length <= 8 and at + length <= len(data))
    value = int.from_bytes(data[at : at + length], "big")
    if marked:
        return value, at + length
    value &= (1 << (7 * length)) - 1
    return (-1 if value == (1 << (7 * length)) - 1 else value), at + length


def _packets(data: bytes) -> list[bytes]:
    _require(data[:4] == bytes.fromhex("1a45dfa3"))
    at = 0
    codecs: list[bytes] = []
    packets: list[bytes] = []
    while at < len(data):
        element, at = _number(data, at, marked=True)
        size, at = _number(data, at, marked=False)
        if element in OPENED:
            continue
        # A size that is not known, -1, leaves a last byte that is no element.
        _require(size <= len(data) - at)
        body, at = data[at : at + size], at + size
        if element in (SIMPLE_BLOCK, BLOCK):
            # The track's number, a time of 2 bytes and the flags stand before the packet.
            _, head = _number(body, 0, marked=False)
            # One packet to a block: a recorder laces none, and a laced one would be misread.
            _require(not body[head + 2] & 0x06)
            packets.append(body[head + 3 :])
        elif element == CODEC:
            codecs.append(body)
    _require(codecs == [b"A_OPUS"] and len(packets) > 0)
    return packets


# -- Writing ----------------------------------------------------------------------------------------------------------


def _element(identity: int, body: bytes) -> bytes:
    return identity.to_bytes((identity.bit_length() + 7) // 8, "big") + (len(body) | 1 << 56).to_bytes(8, "big") + body


def _webm(packets: list[bytes], lengths: list[float]) -> bytes:
    # A packet of two channels says so in its first byte.
    channels = 2 if any(packet[0] & 4 for packet in packets) else 1
    # https://www.rfc-editor.org/rfc/rfc7845#section-5.1, with nothing to leave out at the start.
    opus = b"OpusHead" + struct.pack("<BBHIhB", 1, channels, 0, 48000, 0, 0)
    audio = _element(0xB5, struct.pack(">d", 48000)) + _element(0x9F, bytes([channels]))
    track = _element(0xD7, b"\1") + _element(0x73C5, b"\1") + _element(0x83, b"\2") + _element(CODEC, b"A_OPUS")
    track += _element(0x63A2, opus) + _element(0xE1, audio)
    # Ticks of a millisecond.
    parts = [_element(0x1549A966, _element(0x2AD7B1, (1_000_000).to_bytes(3, "big")))]
    parts.append(_element(0x1654AE6B, _element(0xAE, track)))
    start = 0.0
    for packet, length in zip(packets, lengths, strict=True):
        # A cluster each, one straight after another: a pause in the upload is not in this file.
        time = _element(0xE7, int(start).to_bytes(4, "big"))
        parts.append(_element(0x1F43B675, time + _element(SIMPLE_BLOCK, b"\x81\0\0\x80" + packet)))
        start += length
    header = _element(0x1A45DFA3, _element(0x4282, b"webm"))
    return header + _element(0x18538067, b"".join(parts))
