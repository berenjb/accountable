"""The dashboard's figures, in one response."""

from collections.abc import Mapping, Sequence
from datetime import date, timedelta

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import Connection, false, select

from app import clock
from app.crm.activities import Entry, entries, newest_first
from app.crm.pipeline import Totals, totals
from app.crm.tables import OPEN_STAGES, activities, deals
from app.db import Read

router = APIRouter(prefix="/api")

FOLLOW_UP_DAYS = 7
RECENT_ENTRIES = 10


class Month(BaseModel):
    month: date
    """The first day of the month."""
    value: int
    count: int


class FunnelStage(BaseModel):
    stage: str
    value: int
    count: int


class FollowUps(BaseModel):
    overdue: list[Entry]
    today: list[Entry]
    next: list[Entry]


class Dashboard(BaseModel):
    months: list[Month]
    """Deals won in this month and the 11 before it, oldest first."""
    open: Totals
    funnel: list[FunnelStage]
    follow_ups: FollowUps
    recent: list[Entry]


def last_12_months(today: date) -> list[date]:
    count = today.year * 12 + today.month - 1
    return [date(month // 12, month % 12 + 1, 1) for month in range(count - 11, count + 1)]


def won_by_month(conn: Connection, today: date) -> list[Month]:
    months = {first: Month(month=first, value=0, count=0) for first in last_12_months(today)}
    won = select(deals.c.close_date, deals.c.value).where(deals.c.stage == "Won", deals.c.close_date >= min(months))
    for close_date, value in conn.execute(won):
        # A won deal can be given a close date in a later month, which isn't part of these 12
        if month := months.get(close_date.replace(day=1)):
            month.value += value
            month.count += 1
    return list(months.values())


def funnel(open_deals: Sequence[Mapping], months: list[Month]) -> list[dict]:
    """The deals at each stage or a later one: the open ones, plus those won in the last 12 months."""
    value, count = sum(month.value for month in months), sum(month.count for month in months)
    steps = [{"stage": "Won", "value": value, "count": count}]
    for stage in reversed(OPEN_STAGES):
        here = [deal["value"] for deal in open_deals if deal["stage"] == stage]
        value, count = value + sum(here), count + len(here)
        steps.append({"stage": stage, "value": value, "count": count})
    return steps[::-1]


def follow_ups(conn: Connection, today: date) -> dict:
    a = activities.c
    query = entries.where(a.follow_up_date <= today + timedelta(days=FOLLOW_UP_DAYS), a.done.is_(false())).order_by(
        a.follow_up_date, a.id
    )
    due = conn.execute(query).mappings().all()
    return {
        "overdue": [entry for entry in due if entry["follow_up_date"] < today],
        "today": [entry for entry in due if entry["follow_up_date"] == today],
        "next": [entry for entry in due if entry["follow_up_date"] > today],
    }


@router.get("/dashboard", response_model=Dashboard)
def read_dashboard(conn: Read):
    today = clock.today()
    still_open = select(deals.c.stage, deals.c.value, deals.c.probability).where(deals.c.stage.in_(OPEN_STAGES))
    open_deals = conn.execute(still_open).mappings().all()
    months = won_by_month(conn, today)
    return {
        "months": months,
        "open": totals(open_deals),
        "funnel": funnel(open_deals, months),
        "follow_ups": follow_ups(conn, today),
        "recent": conn.execute(entries.order_by(*newest_first).limit(RECENT_ENTRIES)).mappings().all(),
    }
