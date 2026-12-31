"""Contacts: the people we deal with, including leads and customers."""

from datetime import date
from typing import Annotated, TypedDict

from fastapi import APIRouter, Query
from pydantic import BaseModel, Field
from sqlalchemy import Connection, case, delete, func, insert, select, update

from app import clock
from app.crm.activities import Timeline, fetch_timeline
from app.crm.fields import Email, Name, OptionalText, RecordId, Status, check_exists
from app.crm.stages import customer_entry, is_late
from app.crm.tables import STATUSES, ContactStatus, activities, contacts, deals, organizations
from app.db import Read, Write
from app.errors import Missing
from app.listing import ListParams, Page, any_case, fetch_page, matches

router = APIRouter(prefix="/api/contacts")


class NewContact(BaseModel):
    # Checking the empty default is what reports a name that was left out
    name: Name = Field(None, validate_default=True)
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: Status = "Lead"


class ContactChanges(TypedDict, total=False):
    name: Name
    email: Email
    phone: OptionalText
    job_title: OptionalText
    organization_id: int | None
    status: Status


class ContactListParams(ListParams):
    status: ContactStatus | None = None
    organization_first: int | None = None
    """Lists this organization's contacts before the others, for the main contact picker."""


class ContactRow(BaseModel):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    job_title: str | None
    email: str | None
    phone: str | None
    status: str


class ContactPage(Page[ContactRow]):
    status_counts: dict[str, int]


class ContactDeal(BaseModel):
    id: int
    name: str
    stage: str
    value: int
    close_date: date
    late: bool


class Contact(ContactRow):
    deals: list[ContactDeal]


class ContactDeleteImpact(BaseModel):
    activities: int
    deals: int


_rows = select(contacts, organizations.c.name.label("organization_name")).outerjoin(
    organizations, contacts.c.organization_id == organizations.c.id
)


def get(conn: Connection, id: int) -> dict:
    row = conn.execute(_rows.where(contacts.c.id == id)).mappings().first()
    if row is None:
        raise Missing("contact")
    their_deals = select(deals).where(deals.c.main_contact_id == id).order_by(deals.c.close_date.desc(), deals.c.id)
    today = clock.today()
    return {
        **row,
        "deals": [
            {**deal, "late": is_late(deal["stage"], deal["close_date"], today)}
            for deal in conn.execute(their_deals).mappings()
        ],
    }


@router.get("", response_model=ContactPage)
def list_contacts(conn: Read, params: Annotated[ContactListParams, Query()]):
    c = contacts.c
    query = _rows
    if params.search.strip():
        query = query.where(matches(params.search, [c.name, c.email, c.phone, c.job_title, organizations.c.name]))

    found = query.subquery()
    counts = dict(conn.execute(select(found.c.status, func.count()).group_by(found.c.status)).all())

    if params.status:
        query = query.where(c.status == params.status)
    sorts = {name: any_case(c[name]) for name in ("name", "job_title", "email", "phone")}
    sorts["organization"] = any_case(organizations.c.name)
    # In the order a contact goes through them
    sorts["status"] = case({status: place for place, status in enumerate(STATUSES)}, value=c.status)
    first = []
    if params.organization_first is not None:
        first = [case((c.organization_id == params.organization_first, 0), else_=1)]
    return {
        **fetch_page(conn, query, params, sorts=sorts, id=c.id, first=first),
        "status_counts": {"All": sum(counts.values()), **{status: counts.get(status, 0) for status in STATUSES}},
    }


@router.post("", response_model=Contact, status_code=201)
def add_contact(conn: Write, body: NewContact):
    values = body.model_dump()
    check_exists(conn, organizations, values, "organization_id", "organization")
    now = clock.now()
    row = insert(contacts).values(**values, created_at=now, updated_at=now)
    id = conn.execute(row.returning(contacts.c.id)).scalar_one()
    if values["status"] == "Customer":
        conn.execute(insert(activities).values(**customer_entry(id, now)))
    return get(conn, id)


@router.get("/{id}", response_model=Contact)
def read_contact(conn: Read, id: RecordId):
    return get(conn, id)


@router.patch("/{id}", response_model=Contact)
def change_contact(conn: Write, id: RecordId, body: ContactChanges):
    before = get(conn, id)
    changes = dict(body)
    check_exists(conn, organizations, changes, "organization_id", "organization")
    now = clock.now()
    conn.execute(update(contacts).where(contacts.c.id == id).values(**changes, updated_at=now))
    if changes.get("status") == "Customer" and before["status"] != "Customer":
        conn.execute(insert(activities).values(**customer_entry(id, now)))
    return get(conn, id)


@router.delete("/{id}", status_code=204)
def delete_contact(conn: Write, id: RecordId):
    if not conn.execute(delete(contacts).where(contacts.c.id == id)).rowcount:
        raise Missing("contact")


@router.get("/{id}/delete-impact", response_model=ContactDeleteImpact)
def contact_delete_impact(conn: Read, id: RecordId):
    return {
        "deals": len(get(conn, id)["deals"]),
        "activities": conn.scalar(select(func.count()).where(activities.c.contact_id == id)),
    }


@router.get("/{id}/timeline", response_model=Timeline)
def contact_timeline(conn: Read, id: RecordId, before: str | None = None):
    get(conn, id)
    their_deals = select(deals.c.id).where(deals.c.main_contact_id == id)
    return fetch_timeline(conn, (activities.c.contact_id == id) | activities.c.deal_id.in_(their_deals), before)
