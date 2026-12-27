"""Recordings made up to the letter of their specifications, of any length, to test how it is measured."""

import struct

# The first byte of an Opus packet of one 20 ms CELT frame.
TOC = bytes([31 << 3])


def element(identity: str, body: bytes) -> bytes:
    return bytes.fromhex(identity) + (len(body) | 1 << 56).to_bytes(8, "big") + body


def webm(seconds: float = 1.0, size: int = 0, extra: bytes = b"", codec: bytes = b"A_OPUS") -> bytes:
    """As a browser records it: a Segment and Clusters of unknown length, one 20 ms packet to a block. `size` pads the
    packets to a file of exactly that many bytes, and `extra` stands before the first cluster.
    """
    unknown = bytes.fromhex("01ffffffffffffff")
    track = element("d7", b"\x01") + element("86", codec)
    head = element("1a45dfa3", b"") + bytes.fromhex("18538067") + unknown
    head += element("1654ae6b", element("ae", track)) + extra
    count = round(seconds / 0.02)

    def made(spare: int) -> bytes:
        out = [head]
        for n in range(count):
            if n % 50 == 0:
                out.append(bytes.fromhex("1f43b675") + unknown + element("e7", (n * 20).to_bytes(4, "big")))
            padding = spare // count + (n < spare % count)
            out.append(element("a3", b"\x81" + struct.pack(">hB", n % 50 * 20, 0x80) + TOC + bytes(padding)))
        return b"".join(out)

    return made(size - len(made(0)) if size else 0)


def ogg(seconds: float = 1.0) -> bytes:
    def page(packets: list[bytes]) -> bytes:
        table = b"".join(bytes([255] * (len(p) // 255) + [len(p) % 255]) for p in packets)
        # The granule position and the checksum are left empty: the length is counted from the packets.
        head = b"OggS\0\0" + bytes(8) + b"ser1" + bytes(8) + bytes([len(table)])
        return head + table + b"".join(packets)

    packets = [TOC + bytes(20)] * round(seconds / 0.02)
    out = page([b"OpusHead" + bytes(11)]) + page([b"OpusTags" + bytes(8)])
    return out + b"".join(page(packets[at : at + 50]) for at in range(0, len(packets), 50))


def box(kind: bytes, body: bytes) -> bytes:
    return struct.pack(">I4s", len(body) + 8, kind) + body


def mp4(seconds: float = 1.0, claimed: int = 1024, packed: int = 4) -> bytes:
    """Fragmented, as a browser records it: AAC-LC at 48 kHz, a fragment to each second. `claimed` is what the header
    says each frame lasts, in 48,000ths of a second, and `packed` the bytes of a frame.
    """
    config = bytes([2 << 3 | 3 >> 1, (3 & 1) << 7 | 1 << 3])
    specific = bytes([5, len(config)]) + config
    decoder = bytes([4, 13 + len(specific), 0x40, 0x15]) + bytes(11) + specific
    esds = box(b"esds", bytes(4) + bytes([3, 3 + len(decoder), 0, 1, 0]) + decoder)
    stsd = box(b"stsd", bytes(4) + struct.pack(">I", 1) + box(b"mp4a", bytes(28) + esds))
    moov = box(b"moov", box(b"trak", box(b"mdia", box(b"minf", box(b"stbl", stsd)))))
    out = box(b"ftyp", b"iso5\0\0\0\0") + moov
    left = round(seconds * 48000 / 1024)
    while left:
        count = min(left, 47)
        left -= count
        # Flags: each sample's duration and size follow.
        trun = bytes([0, 0, 3, 0]) + struct.pack(">I", count) + struct.pack(">II", claimed, packed) * count
        tfhd = bytes(4) + struct.pack(">I", 1)
        out += box(b"moof", box(b"traf", box(b"tfhd", tfhd) + box(b"trun", trun)))
        out += box(b"mdat", bytes(packed) * count)
    return out
