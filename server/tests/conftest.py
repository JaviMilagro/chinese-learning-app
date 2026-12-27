import os
import tempfile
from collections.abc import Iterator

import psycopg
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.main import create_app
from app.services.caps import Feature
from app.settings import Settings
from migrate import local_database, migrate

URL = "https://project.supabase.co"
KEY = "sb_secret_test"

# The tests of one module share a database, and so the app's day. The app's caps have tests of their own, which set
# them; every other test has them out of its way.
os.environ.update({f"APP_CAP_{feature.upper()}": str(10**9) for feature in Feature})


@pytest.fixture
def app() -> FastAPI:
    return create_app(Settings(_env_file=None, supabase_url=URL, supabase_secret_key=KEY))


@pytest.fixture
def client(app: FastAPI) -> TestClient:
    return TestClient(app)


@pytest.fixture(scope="module")
def address() -> Iterator[str]:
    """A throwaway Postgres with the migrations."""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as directory:
        server, address = local_database(directory)
        with psycopg.connect(address, autocommit=True) as db:
            db.execute("set role migrator")
            migrate(db)
        yield address
        server.cleanup()
