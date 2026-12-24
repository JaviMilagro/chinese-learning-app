"""What the export scripts read from the prototype units and the recording tables."""

import json
import re
import subprocess
from pathlib import Path
from typing import Any

import words_export as W

# The units are JavaScript, so node evaluates them. They only declare values and functions.
EVALUATE = """
const vm = require('vm');
const source = require('fs').readFileSync(process.argv[1], 'utf8');
const value = vm.runInNewContext(source + '\\n;JSON.stringify(' + process.argv[2] + ')', {});
process.stdout.write(value);
"""


def table(unit: Path, names: str) -> Any:
    """The value of the JavaScript expression `names` after the unit file has run."""
    command = ["node", "-e", EVALUATE, str(unit), names]
    done = subprocess.run(command, capture_output=True, encoding="utf-8", check=True)
    return json.loads(done.stdout)


def canvas_files() -> dict[str, str]:
    """canvas URL -> the file under assets/audio/ (assets/audio/README.md)."""
    readme = (W.ROOT / "assets" / "audio" / "README.md").read_text(encoding="utf-8")
    rows = r"^\| `([\w/-]+\.mp4)` \|.*\| `(/_blob/\w+)` \|$"
    return {url: name for name, url in re.findall(rows, readme, re.M)}
