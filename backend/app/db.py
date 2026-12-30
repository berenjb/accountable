"""Connections to the database, and how times are stored in it."""

import os
from collections.abc import Iterator
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Connection, DateTime, Engine, MetaData, TypeDecorator, create_engine, event

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_PATH = ROOT / "data" / "accountable.db"

metadata = MetaData()


class UtcDateTime(TypeDecorator):
    """Stores times in UTC, and always gives back times that know they are in UTC."""

    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect):
        if value is None:
            return None
        value = value.astimezone(timezone.utc)
        return value.replace(tzinfo=None) if dialect.name == "sqlite" else value

    def process_result_value(self, value: datetime | None, dialect):
        if value is None:
            return None
        return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


def path() -> Path:
    """ACCOUNTABLE_DB_PATH if it is set (relative to the repo root), or data/accountable.db."""
    return ROOT / os.environ.get("ACCOUNTABLE_DB_PATH", DEFAULT_PATH)


def engine() -> Engine:
    return _engine(path())


@lru_cache
def _engine(file: Path) -> Engine:
    file.parent.mkdir(parents=True, exist_ok=True)
    made = create_engine(f"sqlite:///{file}")

    @event.listens_for(made, "connect")
    def set_up(connection, _record):
        # SQLAlchemy starts the transactions itself, in begin() below.
        connection.isolation_level = None
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute("PRAGMA journal_mode = WAL")
        # SQLite's own lower() only knows English letters. Postgres handles the rest already.
        connection.create_function("lower", 1, lambda text: text and text.lower(), deterministic=True)

    @event.listens_for(made, "begin")
    def begin(connection):
        # A write takes its lock at the start, so two quick saves queue up and never clash halfway.
        writing = connection.get_execution_options().get("writing")
        connection.exec_driver_sql("BEGIN IMMEDIATE" if writing else "BEGIN")

    return made


def reading() -> Iterator[Connection]:
    with engine().connect() as connection:
        yield connection


def writing() -> Iterator[Connection]:
    """One transaction: saved if all goes well, undone if anything fails."""
    with engine().execution_options(writing=True).begin() as connection:
        yield connection


# The "function" scope finishes the transaction before the response is sent.
Read = Annotated[Connection, Depends(reading, scope="function")]
Write = Annotated[Connection, Depends(writing, scope="function")]
