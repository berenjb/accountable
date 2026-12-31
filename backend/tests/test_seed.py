from collections import Counter
from datetime import date, datetime, timedelta
from itertools import pairwise

import pytest
from sqlalchemy import func, insert, select, update

from app import clock, db
from app.crm import sample_data
from app.crm.tables import OPEN_STAGES, STAGES, STATUSES, activities, contacts, deals, organizations
from conftest import TODAY


def rows(table):
    with db.engine().connect() as conn:
        return conn.execute(select(table).order_by(table.c.id)).mappings().all()


def everything():
    return [rows(table) for table in (organizations, contacts, deals, activities)]


def test_the_amounts_and_the_mix():
    sample_data.reset()
    assert len(rows(organizations)) == 40
    assert len({row["name"] for row in rows(organizations)}) == 40
    assert len({row["industry"] for row in rows(organizations)}) == 8
    assert len(rows(contacts)) == 120
    assert all(count >= 15 for count in Counter(row["status"] for row in rows(contacts)).values())
    assert {row["status"] for row in rows(contacts)} == set(STATUSES)

    all_deals = rows(deals)
    assert len(all_deals) == 90
    assert len({row["name"] for row in all_deals}) == 90
    assert {row["stage"] for row in all_deals} == set(STAGES)
    assert sum(5_000 <= row["value"] <= 120_000 for row in all_deals) > 80
    still_open = [row for row in all_deals if row["stage"] in OPEN_STAGES]
    assert 2 <= sum(row["close_date"] < TODAY for row in still_open) <= 6
    assert sum(row["close_date"] > TODAY for row in still_open) > 20

    log = rows(activities)
    assert 380 <= len(log) <= 420
    assert Counter(row["kind"] for row in log)["Note"] > 40
    waiting = [row["follow_up_date"] - TODAY for row in log if row["follow_up_date"] and not row["done"]]
    assert sum(due.days < 0 for due in waiting) == 3
    assert sum(due.days == 0 for due in waiting) == 2
    assert sum(0 < due.days <= 7 for due in waiting) == 5


# The start and end of a month, a leap day and a new year are where dates go wrong
@pytest.mark.parametrize(
    "today",
    [
        TODAY,
        date(2026, 1, 1),
        date(2026, 3, 1),
        date(2027, 12, 31),
        date(2028, 2, 29),
        date(2026, 11, 30),
    ],
)
def test_dates_are_relative_to_today(today, monkeypatch):
    now = datetime(today.year, today.month, today.day, 8, 5).astimezone()
    monkeypatch.setattr(clock, "now", lambda: now)
    sample_data.reset()
    first_month = date(today.year - 1, today.month, 1) + timedelta(days=32)
    for stage in ("Won", "Lost"):
        closed = [row["close_date"] for row in rows(deals) if row["stage"] == stage]
        assert max(closed) <= today
        assert min(closed) >= first_month.replace(day=1)
        assert len({day.month for day in closed}) >= 8
        assert sum(day >= today - timedelta(days=30) for day in closed) >= 3
    assert all(row["occurred_at"] <= now for row in rows(activities))


def test_each_history_leads_to_the_deals_stage():
    sample_data.reset()
    log = sorted(rows(activities), key=lambda row: (row["occurred_at"], row["id"]))
    by_id = {row["id"]: row for row in rows(deals)}
    for deal in by_id.values():
        moves = [row for row in log if row["deal_id"] == deal["id"] and row["kind"] == "Stage change"]
        for earlier, later in pairwise(moves):
            assert earlier["to_stage"] == later["from_stage"]
        if moves:
            assert moves[-1]["to_stage"] == deal["stage"]
        if deal["stage"] in ("Won", "Lost"):
            assert moves[-1]["occurred_at"].astimezone().date() == deal["close_date"]
        logged = [row["occurred_at"] for row in log if row["deal_id"] == deal["id"]]
        assert all(when >= deal["created_at"] for when in logged)


def test_customers_are_the_contacts_of_won_deals():
    sample_data.reset()
    winners = {row["main_contact_id"] for row in rows(deals) if row["stage"] == "Won"} - {None}
    assert {row["id"] for row in rows(contacts) if row["status"] == "Customer"} == winners
    entries = Counter(row["contact_id"] for row in rows(activities) if row["kind"] == "Became a customer")
    assert entries == {winner: 1 for winner in winners}


def test_positions_are_in_order_in_each_column():
    sample_data.reset()
    for stage in STAGES:
        places = sorted(row["position"] for row in rows(deals) if row["stage"] == stage)
        assert places == list(range(len(places)))


def test_the_same_data_every_time_and_a_reset_removes_changes():
    sample_data.reset()
    first = everything()
    with db.engine().execution_options(writing=True).begin() as conn:
        conn.execute(update(contacts).values(name="Changed"))
        times = {"created_at": clock.now(), "updated_at": clock.now()}
        conn.execute(insert(organizations).values(name="Extra", **times))
    assert everything() != first
    sample_data.reset()
    assert everything() == first


def test_the_first_start_fills_the_database_and_later_ones_leave_it_alone():
    sample_data.prepare()
    assert len(rows(organizations)) == 40
    with db.engine().execution_options(writing=True).begin() as conn:
        for table in (activities, deals, contacts, organizations):
            conn.execute(table.delete())
    sample_data.prepare()
    assert rows(organizations) == []


def test_the_large_data_set():
    sample_data.reset(sample_data.LARGE)
    with db.engine().connect() as conn:
        counts = [
            conn.scalar(select(func.count()).select_from(t)) for t in (organizations, contacts, deals, activities)
        ]
    assert counts == [2_000, 5_000, 2_000, 20_000]
