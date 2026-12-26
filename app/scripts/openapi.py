"""Writes app/src/lib/api-types/openapi.json from the server's routes; `npm run types` makes the app's types of it.

Run from server/:  uv run python ../app/scripts/openapi.py [--check]
"""

import json
import os
import sys
from pathlib import Path

sys.path.insert(0, os.getcwd())

from app.main import create_app  # noqa: E402
from app.settings import Settings  # noqa: E402

TARGET = Path(__file__).parent.parent / "src" / "lib" / "api-types" / "openapi.json"

# No setting is read: the routes do not depend on them.
app = create_app(Settings(_env_file=None, supabase_url="https://x.example", supabase_secret_key="sb_secret_x"))
schema = json.dumps(app.openapi(), indent=2, sort_keys=True) + "\n"

if "--check" not in sys.argv:
    TARGET.parent.mkdir(exist_ok=True)
    TARGET.write_text(schema, encoding="utf-8", newline="\n")
elif json.loads(TARGET.read_text(encoding="utf-8")) != json.loads(schema):
    sys.exit("The server's OpenAPI differs from the app's copy: run app/scripts/openapi.py, then npm run types")
