"""Recordings made up to the letter of their specifications, of any length, to test how it is measured."""

import struct

# The first byte of an Opus packet of one 20 ms CELT frame.
TOC = bytes([31 << 3])


def element(identity: str, body: bytes) -> bytes:
    return bytes.fromhex(identity) + (len(body) | 1 << 56).to_bytes(8, "big") + body


def webm(seconds: float = 1.0, size: int = 0, extra: bytes = b"", codec: bytes = b"A_OPUS", number: int = 1) -> bytes:
    """As a browser records it: a Segment and Clusters of unknown length, one 20 ms packet to a block. `size` pads the
    packets to a file of exactly that many bytes, `extra` stands before the first cluster, and `number` is the track's.
    """
    unknown = bytes.fromhex("01ffffffffffffff")
    track = element("d7", bytes([number])) + element("86", codec)
    head = element("1a45dfa3", b"") + bytes.fromhex("18538067") + unknown
    head += element("1654ae6b", element("ae", track)) + extra
    count = round(seconds / 0.02)

    def made(spare: int) -> bytes:
        out = [head]
        for n in range(count):
            if n % 50 == 0:
                out.append(bytes.fromhex("1f43b675") + unknown + element("e7", (n * 20).to_bytes(4, "big")))
            padding = spare // count + (n < spare % count)
            out.append(
                element("a3", bytes([0x80 | number]) + struct.pack(">hB", n % 50 * 20, 0x80) + TOC + bytes(padding))
            )
        return b"".join(out)

    return made(size - len(made(0)) if size else 0)


# Segment, Tracks, TrackEntry, Cluster.
PARENTS = {0x18538067, 0x1654AE6B, 0xAE, 0x1F43B675}


def walk(data: bytes) -> list[tuple[int, bytes]]:
    """Every element of a file that declares all its sizes, followed to the letter of them, as a decoder would: the
    number and the body of each that holds no others. Fails where a child does not end with its parent."""
    found: list[tuple[int, bytes]] = []
    at = 0
    while at < len(data):
        head = at + 9 - data[at].bit_length()
        identity = int.from_bytes(data[at:head], "big")
        start = head + 9 - data[head].bit_length()
        size = int.from_bytes(data[head:start], "big") & ((1 << 7 * (start - head)) - 1)
        at = start + size
        assert at <= len(data)
        found += walk(data[start:at]) if identity in PARENTS else [(identity, data[start:at])]
    return found


def packets(sent: bytes) -> list[bytes]:
    """The packets a decoder gets from a file the server wrote."""
    # Past the track's number, the time and the flags.
    return [body[4:] for identity, body in walk(sent) if identity == 0xA3]


def times(sent: bytes) -> list[int]:
    """When each cluster of such a file begins, in milliseconds."""
    return [int.from_bytes(body, "big") for identity, body in walk(sent) if identity == 0xE7]
