import os
import tempfile
from datetime import date, datetime, timedelta
from pathlib import Path

# Set before the app is imported, so nothing here can ever reach the real database.
os.environ["ACCOUNTABLE_DB_PATH"] = str(Path(tempfile.mkdtemp()) / "unused.db")

import pytest
from fastapi.testclient import TestClient

from app import clock, db
from app.main import app

TODAY = date(2026, 3, 12)
NOW = datetime(2026, 3, 12, 10, 0).astimezone()


@pytest.fixture(autouse=True)
def database(tmp_path, monkeypatch):
    """A new, empty database for each test."""
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "test.db"))
    assert db.path() != db.DEFAULT_PATH
    yield
    db.engine().dispose()


@pytest.fixture(autouse=True)
def fixed_time(monkeypatch):
    monkeypatch.setattr(clock, "now", lambda: NOW)


@pytest.fixture
def set_now(monkeypatch):
    """Moves the clock: set_now(day=3) is three days later."""
    return lambda **later: monkeypatch.setattr(clock, "now", lambda: NOW + timedelta(**later))


@pytest.fixture
def client():
    """The API, with empty tables."""
    db.metadata.create_all(db.engine())
    return TestClient(app, base_url="http://localhost")


@pytest.fixture
def api(client):
    return Api(client)


class Api:
    """Short ways to add records and read them back. Every call must succeed."""

    def __init__(self, client):
        self.client = client

    def _send(self, method, path, **options):
        response = self.client.request(method, f"/api{path}", **options)
        assert response.is_success, response.text
        return response.json() if response.content else None

    def get(self, path, **params):
        return self._send("GET", path, params=params)

    def post(self, path, **body):
        return self._send("POST", path, json=body)

    def patch(self, path, **body):
        return self._send("PATCH", path, json=body)

    def delete(self, path):
        return self._send("DELETE", path)

    def organization(self, name="Acme", **fields):
        return self.post("/organizations", name=name, **fields)["id"]

    def contact(self, name="Dana Reyes", **fields):
        return self.post("/contacts", name=name, **fields)["id"]

    def deal(self, name="Acme renewal", value=1000, **fields):
        fields.setdefault("organization_id", None)
        fields["organization_id"] = fields["organization_id"] or self.organization()
        return self.post("/deals", name=name, value=value, **fields)["id"]

    def log(self, description="Hello", kind="Note", **fields):
        return self.post("/activities", description=description, kind=kind, **fields)["id"]

    def timeline(self, kind, id):
        """The descriptions in a timeline, in order."""
        return [entry["description"] for entry in self.get(f"/{kind}/{id}/timeline")["items"]]

    def column(self, stage):
        return next(column for column in self.get("/pipeline")["columns"] if column["stage"] == stage)

    def cards(self, stage):
        return [card["id"] for card in self.column(stage)["cards"]]


def days(count):
    """A date counted from today, as the API writes it."""
    return (TODAY + timedelta(days=count)).isoformat()
