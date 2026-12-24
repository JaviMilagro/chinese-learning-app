import os
import subprocess
import sys
from pathlib import Path


def test_vocab_check_script() -> None:
    script = Path(__file__).with_name("test_vocab_check.py")
    env = {**os.environ, "PYTHONUTF8": "1"}
    done = subprocess.run(
        [sys.executable, str(script)], env=env, capture_output=True, encoding="utf-8"
    )
    assert done.returncode == 0, done.stdout + done.stderr
