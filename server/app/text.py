"""The type of every string a learner sends, in the model of a request.

A lone surrogate cannot be written as UTF-8 and the database refuses a NUL, so a request with either is refused before
anything is stored, sent to a provider or counted against a cap.
"""

import re
from typing import Annotated

from pydantic import AfterValidator

REFUSED = re.compile("[\x00\ud800-\udfff]")


def storable(text: str) -> str:
    # Pydantic itself refuses a surrogate only in a string that also has a limit.
    if REFUSED.search(text):
        raise ValueError("not text")
    return text


Text = Annotated[str, AfterValidator(storable)]
