"""The files under data/, as the app has them."""

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

DATA = Path(__file__).parents[3] / "data"


@lru_cache
def read_data(path: str) -> Any:
    return json.loads((DATA / path).read_text(encoding="utf-8"))
