"""Deals: the potential sales."""

from datetime import date
from typing import Annotated, TypedDict

from fastapi import APIRouter, Query
from pydantic import BaseModel, Field
from sqlalchemy import Connection, RowMapping, case, delete, func, select

from app import clock
from app.crm import stages
from app.crm.activities import Timeline, fetch_timeline
from app.crm.fields import (
    Day,
    Name,
    OptionalDay,
    OrganizationId,
    Probability,
    RecordId,
    Stage,
    Value,
    check_exists,
)
from app.crm.tables import STAGES, activities, contacts, deals, organizations
from app.db import Read, Write
from app.errors import Missing
from app.listing import ListParams, Page, any_case, fetch_page, matches

router = APIRouter(prefix="/api/deals")


class NewDeal(BaseModel):
    # Checking the empty defaults is what reports a required field that was left out
    name: Name = Field(None, validate_default=True)
    organization_id: OrganizationId = Field(None, validate_default=True)
    main_contact_id: int | None = None
    stage: Stage = "New"
    value: Value = Field(None, validate_default=True)
    # Left out, these two start at the stage's usual figures
    probability: Probability | None = None
    close_date: OptionalDay = None


class DealChanges(TypedDict, total=False):
    name: Name
    organization_id: OrganizationId
    main_contact_id: int | None
    stage: Stage
    value: Value
    probability: Probability
    close_date: Day


class Deal(BaseModel):
    id: int
    name: str
    organization_id: int
    organization_name: str
    main_contact_id: int | None
    main_contact_name: str | None
    stage: str
    value: int
    probability: int
    close_date: date
    late: bool


class DealDeleteImpact(BaseModel):
    activities: int


# Every way of listing deals shows the names of the organization and the main contact
rows = (
    select(deals, organizations.c.name.label("organization_name"), contacts.c.name.label("main_contact_name"))
    .join(organizations, deals.c.organization_id == organizations.c.id)
    .outerjoin(contacts, deals.c.main_contact_id == contacts.c.id)
)


def with_late(row: RowMapping, today: date) -> dict:
    return {**row, "late": stages.is_late(row["stage"], row["close_date"], today)}


def get(conn: Connection, id: int) -> dict:
    row = conn.execute(rows.where(deals.c.id == id)).mappings().first()
    if row is None:
        raise Missing("deal")
    return with_late(row, clock.today())


def _check_links(conn: Connection, values: dict) -> None:
    check_exists(conn, organizations, values, "organization_id", "organization")
    check_exists(conn, contacts, values, "main_contact_id", "contact")


@router.get("", response_model=Page[Deal])
def list_deals(conn: Read, params: Annotated[ListParams, Query()]):
    d = deals.c
    query = rows
    if params.search.strip():
        query = query.where(matches(params.search, [d.name, organizations.c.name, contacts.c.name]))
    sorts = {
        "name": any_case(d.name),
        "organization": any_case(organizations.c.name),
        "main_contact": any_case(contacts.c.name),
        "stage": case({stage: place for place, stage in enumerate(STAGES)}, value=d.stage),
        "value": d.value,
        "probability": d.probability,
        "close_date": d.close_date,
    }
    page = fetch_page(conn, query, params, sorts=sorts, id=d.id)
    today = clock.today()
    return {**page, "items": [with_late(row, today) for row in page["items"]]}


@router.post("", response_model=Deal, status_code=201)
def add_deal(conn: Write, body: NewDeal):
    values = body.model_dump()
    _check_links(conn, values)
    return get(conn, stages.add_deal(conn, values, now=clock.now(), today=clock.today()))


@router.get("/{id}", response_model=Deal)
def read_deal(conn: Read, id: RecordId):
    return get(conn, id)


@router.patch("/{id}", response_model=Deal)
def change_deal(conn: Write, id: RecordId, body: DealChanges):
    changes = dict(body)
    _check_links(conn, changes)
    stages.update_deal(conn, id, changes, now=clock.now(), today=clock.today())
    return get(conn, id)


@router.delete("/{id}", status_code=204)
def delete_deal(conn: Write, id: RecordId):
    if not conn.execute(delete(deals).where(deals.c.id == id)).rowcount:
        raise Missing("deal")


@router.get("/{id}/delete-impact", response_model=DealDeleteImpact)
def deal_delete_impact(conn: Read, id: RecordId):
    get(conn, id)
    return {"activities": conn.scalar(select(func.count()).where(activities.c.deal_id == id))}


@router.get("/{id}/timeline", response_model=Timeline)
def deal_timeline(conn: Read, id: RecordId, before: str | None = None):
    get(conn, id)
    return fetch_timeline(conn, activities.c.deal_id == id, before)
