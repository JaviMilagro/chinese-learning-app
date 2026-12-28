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
