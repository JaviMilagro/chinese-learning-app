"""How long a recording lasts, counted from the audio itself (docs/contracts/api.md, HSK Speaking).

The transcription is paid by the second, and a header can say anything, so what a file says of its own length is not
read: every Opus packet tells how long it plays, and every AAC frame is 1,024 samples. Only the shape a browser's
recorder writes is taken, not all a format allows: one track, and sound that lies where it is counted, one packet after
another. A decoder follows more than that, so everything else is refused (ValueError).

https://www.rfc-editor.org/rfc/rfc6716#section-3.1 (Opus), rfc7845 (Ogg Opus), rfc8794 (EBML, WebM), ISO 14496-12
(MP4) and 14496-3 (AudioSpecificConfig).
"""

import struct
from collections.abc import Iterator

# More than a recorder writes in 95 s: that many of the shortest Opus packet, 2.5 ms.
MOST_PACKETS = 40_000
# What a browser's recorder puts beside its sound, many times over. More than this could hide sound from the count.
UNREAD_BYTES = 10_000
# Two channels of the longest AAC-LC frame.
AAC_FRAME_BYTES = 1536
AAC_RATES = (96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350)


def seconds(audio: bytes, media_type: str) -> float:
    try:
        return {"audio/webm": _webm, "audio/ogg": _ogg, "audio/mp4": _mp4}[media_type](audio)
    except (IndexError, KeyError, struct.error) as error:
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
            # One track, and one packet to a block: a recorder laces none.
            _require(track == 1 and not flags & 0x06)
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
                _require(value == 1)
        elif element == CODEC:
            codecs.append(body)
        else:
            _require(element in SKIPPED)
            unread += size
    _require(bool(ends) and codecs == [b"A_OPUS"] and unread <= UNREAD_BYTES)
    # A pause between two blocks may be heard as silence, so the time they span counts too.
    return max(played, max(ends) - min(starts))


# -- Ogg --------------------------------------------------------------------------------------------------------------


def _ogg(data: bytes) -> float:
    at, ended, played, unread = 0, 0, 0.0, 0
    # One stream, and the packet of it not yet ended.
    serial, packet = data[14:18], bytearray()
    while at < len(data):
        _require(data[at : at + 5] == b"OggS\0" and data[at + 14 : at + 18] == serial)
        # A page says whether it carries a packet on. A decoder drops one that is not, and reads what follows alone.
        _require(bool(data[at + 5] & 1) == bool(packet))
        count = data[at + 26]
        table = data[at + 27 : at + 27 + count]
        body = at + 27 + count
        at = body + sum(table)
        _require(len(table) == count and at <= len(data))
        for length in table:
            packet += data[body : body + length]
            body += length
            if length == 255:
                continue
            if ended == 0:
                _require(packet.startswith(b"OpusHead"))
            elif ended == 1:
                _require(packet.startswith(b"OpusTags"))
                unread = len(packet)
            else:
                played += _opus(bytes(packet))
            ended += 1
            packet.clear()
    _require(played > 0 and unread <= UNREAD_BYTES and not packet)
    return played


# -- MP4 --------------------------------------------------------------------------------------------------------------

# The boxes a recorder writes in each box, each once at most. A decoder reads a box wherever it stands, so no other may.
HOLDS = {
    b"moov": {b"mvhd", b"trak", b"mvex"},
    b"mvex": {b"trex"},
    b"trak": {b"tkhd", b"mdia"},
    b"mdia": {b"mdhd", b"hdlr", b"minf"},
    b"minf": {b"smhd", b"dinf", b"stbl"},
    b"dinf": {b"dref"},
    b"stbl": {b"stsd", b"stts", b"stsc", b"stsz", b"stco"},
    b"moof": {b"mfhd", b"traf"},
    b"traf": {b"tfhd", b"tfdt", b"trun"},
    b"Opus": {b"dOps", b"btrt"},
    b"mp4a": {b"esds", b"btrt"},
}


def _boxes(data: bytes) -> Iterator[tuple[bytes, bytes]]:
    at = 0
    while at < len(data):
        size, kind = struct.unpack_from(">I4s", data, at)
        _require(8 <= size <= len(data) - at)
        yield kind, data[at + 8 : at + size]
        at += size


def _held(body: bytes, kind: bytes) -> dict[bytes, bytes]:
    """The boxes inside a box, by their kind."""
    found: dict[bytes, bytes] = {}
    for each, inside in _boxes(body):
        _require(each in HOLDS[kind] and each not in found)
        found[each] = inside
    return found


def _aac_frame(esds: bytes) -> float:
    """How long a frame lasts, from the decoder's own settings in the sample entry's esds box."""
    at = 4

    def descriptor(tag: int) -> None:
        nonlocal at
        _require(esds[at] == tag)
        at += 1
        while esds[at] & 0x80:
            at += 1
        at += 1

    descriptor(3)
    flags = esds[at + 2]
    _require(not flags & 0xE0)
    at += 3
    descriptor(4)
    at += 13
    descriptor(5)
    bits = int.from_bytes(esds[at : at + 2], "big")
    kind, rate = bits >> 11, (bits >> 7) & 15
    # AAC-LC, also as the core of HE-AAC, whose doubled samples come at the doubled rate.
    _require(kind in (2, 5, 29))
    return 1024 / AAC_RATES[rate]


def _frame(moov: bytes) -> float:
    """How long a frame of the one track lasts; 0 for Opus, whose packets say it themselves."""
    trak = _held(_held(moov, b"moov")[b"trak"], b"trak")
    minf = _held(_held(trak[b"mdia"], b"mdia")[b"minf"], b"minf")
    _held(minf.get(b"dinf", b""), b"dinf")
    tables = _held(minf[b"stbl"], b"stbl")
    _held(_held(moov, b"moov").get(b"mvex", b""), b"mvex")
    # Every sample is in a fragment: the moov's own tables, where it has them, list none.
    _require(all(not any(body) for kind, body in tables.items() if kind != b"stsd"))
    [(codec, entry)] = _boxes(tables[b"stsd"][8:])
    _require(codec in (b"Opus", b"mp4a") and entry[8:10] == b"\0\0")
    settings = _held(entry[28:], codec)
    return _aac_frame(settings[b"esds"]) if codec == b"mp4a" else 0.0


def _sizes(moof: bytes, most: int) -> tuple[int, ...]:
    """The size of each sample of a fragment, whose sound begins where the mdat that follows it does."""
    traf = _held(_held(moof, b"moof")[b"traf"], b"traf")
    # No other base to count the offset from than the moof's own first byte.
    _require(not traf[b"tfhd"][3] & 0x1)
    trun = traf[b"trun"]
    flags, count, offset = struct.unpack_from(">III", trun)
    # An offset to the sound and the size of each sample are both given.
    _require(flags & 0x201 == 0x201 and offset == len(moof) + 16)
    start = 12 + 4 * bool(flags & 0x4)
    step = sum(4 for bit in (0x100, 0x200, 0x400, 0x800) if flags & bit)
    _require(count <= most and len(trun) == start + step * count)
    start += 4 * bool(flags & 0x100)
    return tuple(struct.unpack_from(">I", trun, start + step * n)[0] for n in range(count))


def _mp4(data: bytes) -> float:
    boxes = list(_boxes(data))
    [(first, _), (second, moov), *fragments] = boxes
    _require(first == b"ftyp" and second == b"moov")
    frame = _frame(moov)
    played, packets = 0.0, 0
    for (head, moof), (body, sound) in zip(fragments[::2], fragments[1::2], strict=True):
        _require(head == b"moof" and body == b"mdat")
        sizes = _sizes(moof, MOST_PACKETS - packets)
        packets += len(sizes)
        # Every byte of sound belongs to a sample that has been listed, and every sample is there.
        _require(sum(sizes) == len(sound))
        at = 0
        for size in sizes:
            _require(size > 0 and (not frame or size <= AAC_FRAME_BYTES))
            played += frame or _opus(sound[at : at + size])
            at += size
    _require(played > 0)
    return played
