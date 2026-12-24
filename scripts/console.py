"""What the scripts share to print Chinese."""

import io
import sys


def utf8_output() -> None:
    """Print UTF-8 also where the system's default is not."""
    if isinstance(sys.stdout, io.TextIOWrapper):
        sys.stdout.reconfigure(encoding="utf-8")
