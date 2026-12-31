from datetime import date

import pytest
from sqlalchemy import column, insert, inspect, select, table
from sqlalchemy.exc import IntegrityError

from app import clock, db
from app.crm.tables import activities, contacts, deals, organizations


@pytest.fixture
def conn():
    with db.engine().execution_options(writing=True).connect() as connection:
        db.metadata.create_all(connection)
        times = {"created_at": clock.now(), "updated_at": clock.now()}
        connection.execute(insert(organizations).values(id=1, name="Acme", **times))
        connection.execute(insert(contacts).values(id=1, name="Dana", status="Lead", **times))
        connection.execute(insert(deals).values(id=1, **deal()))
        yield connection


def deal(**changes):
    return {
        "name": "Renewal",
        "organization_id": 1,
        "stage": "New",
        "value": 1,
        "probability": 10,
        "position": 0,
        "close_date": date(2026, 4, 1),
        "created_at": clock.now(),
        "updated_at": clock.now(),
        **changes,
    }


def activity(**changes):
    return {
        "kind": "Note",
        "description": "Hello",
        "occurred_at": clock.now(),
        "created_at": clock.now(),
        "updated_at": clock.now(),
        **changes,
    }


@pytest.mark.parametrize(
    "table, values",
    [
        (deals, deal(stage="Paused")),
        (deals, deal(value=-1)),
        (deals, deal(probability=-1)),
        (deals, deal(probability=101)),
        (deals, deal(organization_id=99)),
        (deals, deal(organization_id=None)),
        (deals, deal(main_contact_id=99)),
        (contacts, {"name": "Lee", "status": "Friend", "created_at": clock.now(), "updated_at": clock.now()}),
        (activities, activity(kind="Meeting", contact_id=1)),
        (activities, activity()),
        (activities, activity(contact_id=1, deal_id=1)),
    ],
)
def test_the_database_refuses_bad_rows(conn, table, values):
    with pytest.raises(IntegrityError):
        conn.execute(insert(table).values(**values))


def test_good_rows_are_accepted(conn):
    conn.execute(insert(deals).values(**deal(value=0, probability=100, main_contact_id=1)))
    conn.execute(insert(activities).values(**activity(contact_id=1)))
    conn.execute(insert(activities).values(**activity(deal_id=1)))


def test_every_index_exists(conn):
    found = {
        (name, tuple(index["column_names"]))
        for name in inspect(conn).get_table_names()
        for index in inspect(conn).get_indexes(name)
    }
    assert found == {
        ("organizations", ("name",)),
        ("contacts", ("name",)),
        ("contacts", ("status",)),
        ("contacts", ("organization_id",)),
        ("deals", ("name",)),
        ("deals", ("organization_id",)),
        ("deals", ("main_contact_id",)),
        ("deals", ("stage", "position")),
        ("deals", ("close_date",)),
        ("activities", ("contact_id",)),
        ("activities", ("deal_id",)),
        ("activities", ("occurred_at",)),
        ("activities", ("follow_up_date",)),
    }
    master = table("sqlite_master", column("name"), column("sql"))
    partial = conn.scalar(select(master.c.sql).where(master.c.name == "ix_activities_open_follow_ups"))
    assert "WHERE follow_up_date IS NOT NULL" in partial


def test_ids_are_never_used_twice(conn):
    first = conn.execute(insert(deals).values(**deal())).inserted_primary_key[0]
    conn.execute(deals.delete().where(deals.c.id == first))
    assert conn.execute(insert(deals).values(**deal())).inserted_primary_key[0] > first


def test_times_come_back_in_utc(conn):
    conn.execute(insert(activities).values(**activity(id=1, contact_id=1)))
    saved = conn.scalar(select(activities.c.occurred_at))
    assert saved == clock.now()
    assert saved.utcoffset().total_seconds() == 0


def test_a_failed_change_leaves_nothing_behind(conn):
    conn.commit()
    writing = db.writing()
    other = next(writing)
    other.execute(insert(deals).values(**deal()))
    with pytest.raises(ZeroDivisionError):
        writing.throw(ZeroDivisionError())
    assert len(conn.execute(select(deals)).all()) == 1
