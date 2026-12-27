"""HSK Speaking: what is made of a transcription."""

import math
from collections.abc import Iterable

from app.services.elevenlabs import HeardWord

# A word heard with less than an even chance. To be set by the trial with real recordings.
UNSURE = math.log(0.5)


def uncertain(words: Iterable[HeardWord]) -> list[str]:
    """The words the recognition was not sure of, in the order said.

    Chinese comes back character by character, so unsure ones that stand together are given as one.
    """
    found: list[str] = []
    together = False
    for word in words:
        unsure = word.type == "word" and word.logprob < UNSURE
        if unsure and together:
            found[-1] += word.text
        elif unsure:
            found.append(word.text)
        together = unsure
    return [text.replace("\0", "") for text in found]
