"""HSK Speaking: what is made of a transcription."""

import math
from collections.abc import Iterable

from app.services.elevenlabs import HeardWord

# A word heard with less than an even chance. To be set by the trial with real recordings.
UNSURE = math.log(0.5)


def uncertain(words: Iterable[HeardWord]) -> list[str]:
    """The words the recognition was not sure of, in the order said.

    Chinese comes back character by character, so unsure ones that stand together are given as one. Punctuation is
    no word: only letters, Chinese characters among them, and figures are kept, and an entry needs a letter.
    """
    found: list[str] = []
    together = False
    for word in words:
        text = "".join(c for c in word.text if c.isalnum())
        # 〇 is a character, though Unicode counts it as a figure.
        unsure = word.type == "word" and word.logprob < UNSURE and any(c.isalpha() or c == "〇" for c in text)
        if unsure and together:
            found[-1] += text
        elif unsure:
            found.append(text)
        together = unsure
    return found
