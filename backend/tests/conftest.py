import os
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="session")
def client(tmp_path_factory):
    db_file = tmp_path_factory.mktemp("db") / "test.db"
    os.environ["REPERIO_DATABASE_URL"] = f"sqlite:///{db_file}"
    os.environ["REPERIO_SECRET_KEY"] = "test-secret-key-for-pytest-only-000000"
    os.environ["REPERIO_CONTENT_DIR"] = str(BACKEND / "content")
    os.environ["REPERIO_LOCAL_MEDIA_DIR"] = str(tmp_path_factory.mktemp("media"))
    os.environ["REPERIO_SEED_ON_START"] = "false"
    os.environ["REPERIO_LOG_JSON"] = "false"

    from app.config import get_settings
    get_settings.cache_clear()
    from app import db as dbmod
    dbmod.reset_engine()
    from app import models  # noqa: F401  (registers tables)
    from app.db import Base, get_engine, session_factory
    Base.metadata.create_all(get_engine())
    from app.services.seed import seed
    with session_factory()() as s:
        seed(s, str(BACKEND / "content"))
        from app import models as m
        from app.services.security import hash_password
        s.add(m.User(email="editor@example.com", display_name="Editor", role="editor",
                     password_hash=hash_password("editor-password-1")))
        s.add(m.User(email="admin@example.com", display_name="Admin", role="admin",
                     password_hash=hash_password("admin-password-1")))
        s.commit()

    from fastapi.testclient import TestClient
    from app.main import create_app
    with TestClient(create_app()) as c:
        yield c


def login(client, email, password):
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(scope="session")
def editor(client):
    return login(client, "editor@example.com", "editor-password-1")


@pytest.fixture(scope="session")
def admin(client):
    return login(client, "admin@example.com", "admin-password-1")


@pytest.fixture(scope="session")
def user(client):
    r = client.post("/api/auth/register", json={"email": "reader@example.com", "password": "reader-password-1",
                                                "display_name": "Reader"})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}
