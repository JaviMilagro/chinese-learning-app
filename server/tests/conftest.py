import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.main import create_app
from app.settings import Settings

URL = "https://project.supabase.co"


@pytest.fixture
def app() -> FastAPI:
    return create_app(Settings(_env_file=None, supabase_url=URL))


@pytest.fixture
def client(app: FastAPI) -> TestClient:
    return TestClient(app)
