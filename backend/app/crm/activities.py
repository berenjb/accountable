"""Activities: what happened with a contact or deal, and the timelines that show it."""

from datetime import date, datetime
from typing import TypedDict

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import ColumnElement, Connection, and_, delete, insert, or_, select, update

from app import clock
from app.crm.fields import Description, Kind, Moment, OptionalDay, RecordId, check_exists
from app.crm.tables import AUTOMATIC_KINDS, activities, contacts, deals
from app.db import Write
from app.errors import Missing, Rejected

router = APIRouter(prefix="/api/activities")

TIMELINE_PAGE = 50


class NewActivity(BaseModel):
    # Checking the empty defaults is what reports a required field that was left out
    kind: Kind = Field(None, validate_default=True)
    description: Description = Field(None, validate_default=True)
    occurred_at: Moment | None = None
    follow_up_date: OptionalDay = None
    done: bool = False
    contact_id: int | None = None
    deal_id: int | None = None


class ActivityChanges(TypedDict, total=False):
    kind: Kind
    description: Description
    occurred_at: Moment
    follow_up_date: OptionalDay
    done: bool


class Entry(BaseModel):
    """An activity, with the name of the record it was logged on."""

    id: int
    kind: str
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None


class Timeline(BaseModel):
    items: list[Entry]
    next: str | None
    """Send this as "before" to get older entries. Empty when there are none."""


entries = (
    select(activities, contacts.c.name.label("contact_name"), deals.c.name.label("deal_name"))
    .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
    .outerjoin(deals, activities.c.deal_id == deals.c.id)
)
newest_first = (activities.c.occurred_at.desc(), activities.c.id.desc())


def fetch_timeline(conn: Connection, which: ColumnElement[bool], before: str | None) -> dict:
    query = entries.where(which)
    if before is not None:
        when, id = _read_place(before)
        query = query.where(
            or_(activities.c.occurred_at < when, and_(activities.c.occurred_at == when, activities.c.id < id))
        )
    rows = conn.execute(query.order_by(*newest_first).limit(TIMELINE_PAGE + 1)).mappings().all()
    items = rows[:TIMELINE_PAGE]
    more = len(rows) > TIMELINE_PAGE
    return {"items": items, "next": f"{items[-1]['occurred_at'].isoformat()}|{items[-1]['id']}" if more else None}


def _read_place(before: str) -> tuple[datetime, int]:
    # The time and the id, because two entries can share a time
    try:
        when, id = before.split("|")
        place = datetime.fromisoformat(when), int(id)
    except ValueError:
        raise Rejected(before="This isn't a place in a timeline") from None
    if place[0].tzinfo is None:
        raise Rejected(before="This isn't a place in a timeline")
    return place


def get(conn: Connection, id: int) -> dict:
    row = conn.execute(entries.where(activities.c.id == id)).mappings().first()
    if row is None:
        raise Missing("activity")
    return dict(row)


def _get_logged(conn: Connection, id: int) -> dict:
    entry = get(conn, id)
    if entry["kind"] in AUTOMATIC_KINDS:
        raise Rejected("The app added this entry itself, so it can't be changed or deleted")
    return entry


@router.post("", response_model=Entry, status_code=201)
def log_activity(conn: Write, body: NewActivity):
    values = body.model_dump()
    if (values["contact_id"] is None) == (values["deal_id"] is None):
        raise Rejected("Log an activity on one contact or one deal")
    check_exists(conn, contacts, values, "contact_id", "contact")
    check_exists(conn, deals, values, "deal_id", "deal")
    now = clock.now()
    values["occurred_at"] = values["occurred_at"] or now
    values["done"] = values["done"] and values["follow_up_date"] is not None
    row = insert(activities).values(**values, created_at=now, updated_at=now)
    return get(conn, conn.execute(row.returning(activities.c.id)).scalar_one())


@router.patch("/{id}", response_model=Entry)
def change_activity(conn: Write, id: RecordId, body: ActivityChanges):
    entry = _get_logged(conn, id)
    changes = dict(body)
    follow_up_date = changes.get("follow_up_date", entry["follow_up_date"])
    if follow_up_date is None:
        changes["done"] = False
    elif follow_up_date != entry["follow_up_date"]:
        # A new date is something new to do, unless the same save says it is done
        changes.setdefault("done", False)
    conn.execute(update(activities).where(activities.c.id == id).values(**changes, updated_at=clock.now()))
    return get(conn, id)


@router.delete("/{id}", status_code=204)
def delete_activity(conn: Write, id: RecordId):
    _get_logged(conn, id)
    conn.execute(delete(activities).where(activities.c.id == id))
