"""How long a recording lasts, counted from the audio itself (docs/contracts/api.md, HSK Speaking).

The transcription is paid by the second, and a header can say anything, so what a file says of its own length is not
read: every Opus packet tells how long it plays, and every AAC frame is 1,024 samples. The containers are the three a
browser's recorder makes. Anything that cannot be followed to its last byte is refused (ValueError).

https://www.rfc-editor.org/rfc/rfc6716#section-3.1 (Opus), rfc7845 (Ogg Opus), rfc8794 (EBML, WebM), ISO 14496-12
(MP4) and 14496-3 (AudioSpecificConfig).
"""

import struct
from collections.abc import Iterator

# What a browser's recorder puts beside its sound, many times over. More than this could hide sound from the count.
UNREAD_BYTES = 10_000
# Two channels of the longest AAC-LC frame.
AAC_FRAME_BYTES = 1536
AAC_RATES = (96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350)


def seconds(audio: bytes, media_type: str) -> float:
    try:
        return {"audio/webm": _webm, "audio/ogg": _ogg, "audio/mp4": _mp4}[media_type](audio)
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
        elif element == TIMECODE:
            cluster = int.from_bytes(body, "big")
        elif element == TIMECODE_SCALE:
            scale = int.from_bytes(body, "big")
        elif element == CODEC:
            codecs.append(body)
        elif element == TRACK_NUMBER:
            _require(int.from_bytes(body, "big") == 1)
        else:
            _require(element in SKIPPED)
            unread += size
    _require(bool(ends) and set(codecs) == {b"A_OPUS"} and unread <= UNREAD_BYTES)
    # A pause between two blocks may be heard as silence, so the time they span counts too.
    return max(played, max(ends) - min(starts))


# -- Ogg --------------------------------------------------------------------------------------------------------------


def _ogg(data: bytes) -> float:
    at, played, unread = 0, 0.0, 0
    # Of each stream: how many packets have ended, and the one not yet ended.
    streams: dict[bytes, tuple[int, bytes]] = {}
    while at < len(data):
        _require(data[at : at + 5] == b"OggS\0")
        serial, count = data[at + 14 : at + 18], data[at + 26]
        table = data[at + 27 : at + 27 + count]
        body = at + 27 + count
        at = body + sum(table)
        _require(len(table) == count and at <= len(data))
        ended, packet = streams.get(serial, (0, b""))
        for length in table:
            packet += data[body : body + length]
            body += length
            if length == 255:
                continue
            if ended == 0:
                _require(packet.startswith(b"OpusHead"))
            elif ended == 1:
                _require(packet.startswith(b"OpusTags"))
                unread += len(packet)
            else:
                played += _opus(packet)
            ended, packet = ended + 1, b""
        streams[serial] = ended, packet
    _require(played > 0 and unread <= UNREAD_BYTES and not any(packet for _, packet in streams.values()))
    return played


# -- MP4 --------------------------------------------------------------------------------------------------------------


def _boxes(data: bytes) -> Iterator[tuple[bytes, bytes]]:
    at = 0
    while at < len(data):
        size, kind = struct.unpack_from(">I4s", data, at)
        head = 8
        if size == 1:
            size, head = struct.unpack_from(">Q", data, at + 8)[0], 16
        _require(head <= size <= len(data) - at)
        yield kind, data[at + head : at + size]
        at += size


def _inside(data: bytes, *path: bytes) -> Iterator[bytes]:
    for kind, body in _boxes(data):
        if kind == path[0]:
            yield from _inside(body, *path[1:]) if path[1:] else [body]


def _one(data: bytes, *path: bytes) -> bytes:
    found = list(_inside(data, *path))
    _require(len(found) == 1)
    return found[0]


def _aac_frame(entry: bytes) -> float:
    """How long a frame lasts, from the decoder's own settings in the sample entry's esds box."""
    at = entry.index(b"esds") + 8

    def descriptor(tag: int) -> None:
        nonlocal at
        _require(entry[at] == tag)
        at += 1
        while entry[at] & 0x80:
            at += 1
        at += 1

    descriptor(3)
    flags = entry[at + 2]
    _require(not flags & 0xE0)
    at += 3
    descriptor(4)
    at += 13
    descriptor(5)
    bits = int.from_bytes(entry[at : at + 2], "big")
    kind, rate = bits >> 11, (bits >> 7) & 15
    # AAC-LC, also as the core of HE-AAC, whose doubled samples come at the doubled rate.
    _require(kind in (2, 5, 29) and rate < len(AAC_RATES))
    return 1024 / AAC_RATES[rate]


def _run(trun: bytes, default: int) -> list[int]:
    """The size of each sample of a fragment's run."""
    flags, count = int.from_bytes(trun[1:4], "big"), int.from_bytes(trun[4:8], "big")
    at = 8 + 4 * bool(flags & 0x1) + 4 * bool(flags & 0x4)
    fields = [bit for bit in (0x100, 0x200, 0x400, 0x800) if flags & bit]
    _require(count <= len(trun) if fields else count <= 100_000)
    if not flags & 0x200:
        return [default] * count
    step, size_at = 4 * len(fields), 4 * fields.index(0x200)
    return [struct.unpack_from(">I", trun, at + step * n + size_at)[0] for n in range(count)]


def _mp4(data: bytes) -> float:
    _require(data[4:8] == b"ftyp")
    moov = _one(data, b"moov")
    stbl = _one(moov, b"trak", b"mdia", b"minf", b"stbl")
    stsd = _one(stbl, b"stsd")
    [(codec, entry)] = list(_boxes(stsd[8:]))
    _require(codec in (b"Opus", b"mp4a"))
    frame = _aac_frame(entry) if codec == b"mp4a" else 0.0
    trex = next(_inside(moov, b"mvex", b"trex"), None)
    default = int.from_bytes(trex[16:20], "big") if trex else 0

    # The samples listed for the next run of sound: in the moov, or in the last moof.
    sizes: list[int] = []
    for stsz in _inside(stbl, b"stsz"):
        same, count = struct.unpack_from(">II", stsz, 4)
        _require(count <= len(data))
        sizes = [same] * count if same else list(struct.unpack_from(f">{count}I", stsz, 12))
    played, unread = 0.0, 0
    for kind, body in _boxes(data):
        if kind == b"moof":
            _require(not sizes)
            for traf in _inside(body, b"traf"):
                tfhd = _one(traf, b"tfhd")
                flags = int.from_bytes(tfhd[1:4], "big")
                at = 8 + 8 * bool(flags & 0x1) + 4 * bool(flags & 0x2) + 4 * bool(flags & 0x8)
                size = struct.unpack_from(">I", tfhd, at)[0] if flags & 0x10 else default
                for trun in _inside(traf, b"trun"):
                    sizes += _run(trun, size)
        elif kind == b"mdat":
            # Every byte of sound belongs to a sample that has been listed, and every sample is there.
            _require(sum(sizes) == len(body))
            at = 0
            for size in sizes:
                _require(size > 0 and (not frame or size <= AAC_FRAME_BYTES))
                played += frame or _opus(body[at : at + size])
                at += size
            sizes = []
        elif kind not in (b"ftyp", b"moov"):
            _require(kind in (b"free", b"skip", b"wide", b"mfra", b"sidx", b"styp", b"udta", b"uuid"))
            unread += len(body)
    _require(played > 0 and not sizes and unread <= UNREAD_BYTES)
    return played
