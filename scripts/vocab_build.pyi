# Types of the parts of vocab_build.py that typed scripts reuse. A test runs stubtest on this file.
from typing import Any

SAY_PARTICLES: dict[str, str]

def separable_verbs() -> dict[str, tuple[str, str]]: ...
def card_from(
    src: dict[str, Any],
    lv: int,
    sep: dict[str, tuple[str, str]],
    review: set[tuple[str, int]],
    hand: bool,
) -> dict[str, Any]: ...
