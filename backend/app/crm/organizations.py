"""Organizations: the companies we do business with."""

from datetime import date
from typing import Annotated, TypedDict

from fastapi import APIRouter, Query
from pydantic import BaseModel, Field
from sqlalchemy import Connection, delete, func, insert, select, update

from app import clock
from app.crm.activities import Timeline, fetch_timeline
from app.crm.fields import Name, OptionalText, RecordId, Website
from app.crm.stages import is_late
from app.crm.tables import OPEN_STAGES, activities, contacts, deals, organizations
from app.db import Read, Write
from app.errors import Missing
from app.listing import ListParams, Page, any_case, fetch_page, matches

router = APIRouter(prefix="/api")


class NewOrganization(BaseModel):
    # Checking the empty default is what reports a name that was left out
    name: Name = Field(None, validate_default=True)
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationChanges(TypedDict, total=False):
    name: Name
    website: Website
    industry: OptionalText
    notes: OptionalText


class OrganizationRow(BaseModel):
    id: int
    name: str
    industry: str | None
    website: str | None
    notes: str | None
    contacts: int
    open_deals: int
    open_value: int


class OrganizationContact(BaseModel):
    id: int
    name: str
    job_title: str | None
    status: str


class OrganizationDeal(BaseModel):
    id: int
    name: str
    stage: str
    value: int
    close_date: date
    late: bool


class Organization(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contacts: list[OrganizationContact]
    deals: list[OrganizationDeal]


class OrganizationDeleteImpact(BaseModel):
    contacts: int
    deals: int
    activities: int


def get(conn: Connection, id: int) -> dict:
    row = conn.execute(select(organizations).where(organizations.c.id == id)).mappings().first()
    if row is None:
        raise Missing("organization")
    people = select(contacts).where(contacts.c.organization_id == id).order_by(any_case(contacts.c.name), contacts.c.id)
    its_deals = select(deals).where(deals.c.organization_id == id).order_by(deals.c.close_date.desc(), deals.c.id)
    today = clock.today()
    return {
        **row,
        "contacts": conn.execute(people).mappings().all(),
        "deals": [
            {**deal, "late": is_late(deal["stage"], deal["close_date"], today)}
            for deal in conn.execute(its_deals).mappings()
        ],
    }


@router.get("/organizations", response_model=Page[OrganizationRow])
def list_organizations(conn: Read, params: Annotated[ListParams, Query()]):
    people = (
        select(contacts.c.organization_id, func.count().label("contacts"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    still_open = (
        select(deals.c.organization_id, func.count().label("open_deals"), func.sum(deals.c.value).label("open_value"))
        .where(deals.c.stage.in_(OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    o = organizations.c
    counts = {
        "contacts": func.coalesce(people.c.contacts, 0),
        "open_deals": func.coalesce(still_open.c.open_deals, 0),
        "open_value": func.coalesce(still_open.c.open_value, 0),
    }
    query = (
        select(o.id, o.name, o.industry, o.website, o.notes, *(count.label(name) for name, count in counts.items()))
        .outerjoin(people, people.c.organization_id == o.id)
        .outerjoin(still_open, still_open.c.organization_id == o.id)
    )
    if params.search.strip():
        query = query.where(matches(params.search, [o.name, o.industry, o.website]))
    texts = {name: any_case(o[name]) for name in ("name", "industry", "website")}
    return fetch_page(conn, query, params, sorts={**texts, **counts}, id=o.id)


@router.post("/organizations", response_model=Organization, status_code=201)
def add_organization(conn: Write, body: NewOrganization):
    now = clock.now()
    row = insert(organizations).values(**body.model_dump(), created_at=now, updated_at=now)
    return get(conn, conn.execute(row.returning(organizations.c.id)).scalar_one())


@router.get("/organizations/{id}", response_model=Organization)
def read_organization(conn: Read, id: RecordId):
    return get(conn, id)


@router.patch("/organizations/{id}", response_model=Organization)
def change_organization(conn: Write, id: RecordId, body: OrganizationChanges):
    conn.execute(update(organizations).where(organizations.c.id == id).values(**body, updated_at=clock.now()))
    return get(conn, id)


@router.delete("/organizations/{id}", status_code=204)
def delete_organization(conn: Write, id: RecordId):
    if not conn.execute(delete(organizations).where(organizations.c.id == id)).rowcount:
        raise Missing("organization")


@router.get("/organizations/{id}/delete-impact", response_model=OrganizationDeleteImpact)
def organization_delete_impact(conn: Read, id: RecordId):
    organization = get(conn, id)
    on_its_deals = activities.join(deals, activities.c.deal_id == deals.c.id)
    return {
        "contacts": len(organization["contacts"]),
        "deals": len(organization["deals"]),
        "activities": conn.scalar(select(func.count()).select_from(on_its_deals).where(deals.c.organization_id == id)),
    }


@router.get("/organizations/{id}/timeline", response_model=Timeline)
def organization_timeline(conn: Read, id: RecordId, before: str | None = None):
    get(conn, id)
    its_deals = select(deals.c.id).where(deals.c.organization_id == id)
    its_contacts = select(contacts.c.id).where(contacts.c.organization_id == id)
    entries = activities.c.deal_id.in_(its_deals) | activities.c.contact_id.in_(its_contacts)
    return fetch_timeline(conn, entries, before)


@router.get("/industries", response_model=list[str])
def list_industries(conn: Read):
    industry = organizations.c.industry
    return conn.scalars(select(industry).where(industry.is_not(None)).distinct().order_by(industry)).all()
