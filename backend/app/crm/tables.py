"""The four CRM tables, with their constraints and indexes."""

from typing import Literal, get_args

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    ForeignKey,
    Index,
    Integer,
    String,
    Table,
    Text,
    false,
)

from app.db import UtcDateTime, metadata

STAGES = ("New", "Qualified", "Proposal", "Negotiation", "Won", "Lost")
OPEN_STAGES = STAGES[:4]
ContactStatus = Literal["Lead", "Qualified", "Customer"]
STATUSES: tuple[ContactStatus, ...] = get_args(ContactStatus)
LOGGED_KINDS = ("Note", "Call", "Email")
AUTOMATIC_KINDS = ("Stage change", "Became a customer")


def _one_of(column: str, values: tuple[str, ...]) -> CheckConstraint:
    return CheckConstraint(Column(column, String).in_(values), name=f"{column}_allowed")


def _times() -> list[Column]:
    return [
        Column("created_at", UtcDateTime, nullable=False),
        Column("updated_at", UtcDateTime, nullable=False),
    ]


# sqlite_autoincrement: the id of a deleted record is never given to a new one, as in Postgres.
organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", Text),
    Column("industry", Text),
    Column("notes", Text),
    *_times(),
    Index("ix_organizations_name", "name"),
    sqlite_autoincrement=True,
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", Text),
    Column("phone", Text),
    Column("job_title", Text),
    Column("organization_id", ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", String(20), nullable=False),
    *_times(),
    _one_of("status", STATUSES),
    Index("ix_contacts_name", "name"),
    Index("ix_contacts_status", "status"),
    Index("ix_contacts_organization_id", "organization_id"),
    sqlite_autoincrement=True,
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("organization_id", ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
    Column("main_contact_id", ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("stage", String(20), nullable=False),
    Column("value", BigInteger, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("position", Integer, nullable=False),
    *_times(),
    _one_of("stage", STAGES),
    CheckConstraint("value >= 0", name="value_allowed"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="probability_allowed"),
    Index("ix_deals_name", "name"),
    Index("ix_deals_organization_id", "organization_id"),
    Index("ix_deals_main_contact_id", "main_contact_id"),
    Index("ix_deals_stage_position", "stage", "position"),
    Index("ix_deals_close_date", "close_date"),
    sqlite_autoincrement=True,
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("kind", String(20), nullable=False),
    Column("contact_id", ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", ForeignKey("deals.id", ondelete="CASCADE")),
    Column("description", Text, nullable=False),
    Column("occurred_at", UtcDateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False, server_default=false()),
    Column("from_stage", String(20)),
    Column("to_stage", String(20)),
    *_times(),
    _one_of("kind", LOGGED_KINDS + AUTOMATIC_KINDS),
    CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name="one_record"),
    Index("ix_activities_contact_id", "contact_id"),
    Index("ix_activities_deal_id", "deal_id"),
    Index("ix_activities_occurred_at", "occurred_at"),
    sqlite_autoincrement=True,
)

_open_follow_up = activities.c.follow_up_date.is_not(None) & activities.c.done.is_(false())
Index(
    "ix_activities_open_follow_ups",
    activities.c.follow_up_date,
    sqlite_where=_open_follow_up,
    postgresql_where=_open_follow_up,
)
