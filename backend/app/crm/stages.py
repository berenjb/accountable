"""The rules for a deal's stage, becoming a customer, late deals and the order of the board.

Every change of stage goes through update_deal, whether it comes from the board, the edit form
or the stage control. The caller passes in "now" and "today".
"""

from datetime import date, datetime, timedelta

from sqlalchemy import ColumnElement, Connection, bindparam, insert, select, update

from app.crm.tables import OPEN_STAGES, activities, contacts, deals
from app.errors import Missing, Rejected

USUAL_PROBABILITY = {"New": 10, "Qualified": 25, "Proposal": 50, "Negotiation": 75, "Won": 100, "Lost": 0}
DAYS_TO_CLOSE = 30
CLOSED_DAYS_ON_BOARD = 30

TOP = object()
"""Put the deal at the top of its column, wherever that is."""


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date, today: date) -> bool:
    return is_open(stage) and close_date < today


def starting_close_date(stage: str, today: date) -> date:
    return today + timedelta(days=DAYS_TO_CLOSE) if is_open(stage) else today


def on_board(today: date) -> ColumnElement[bool]:
    """Every open deal, and the closed ones from the last 30 days."""
    return deals.c.stage.in_(OPEN_STAGES) | (deals.c.close_date >= today - timedelta(days=CLOSED_DAYS_ON_BOARD))


def stage_change_entry(deal_id: int, from_stage: str, to_stage: str, now: datetime) -> dict:
    return {
        "kind": "Stage change",
        "deal_id": deal_id,
        "from_stage": from_stage,
        "to_stage": to_stage,
        "description": f"Moved from {from_stage} to {to_stage}",
        "occurred_at": now,
        "created_at": now,
        "updated_at": now,
    }


def customer_entry(contact_id: int, now: datetime, won_deal: str | None = None) -> dict:
    return {
        "kind": "Became a customer",
        "contact_id": contact_id,
        "description": f"Became a customer when {won_deal} was won" if won_deal else "Became a customer",
        "occurred_at": now,
        "created_at": now,
        "updated_at": now,
    }


def add_deal(conn: Connection, values: dict, *, now: datetime, today: date) -> int:
    """Adds a deal at the top of its column. Nothing moved, so there is no stage-change entry."""
    stage = values["stage"]
    row = {
        **values,
        "probability": _first(values.get("probability"), USUAL_PROBABILITY[stage]),
        "close_date": _first(values.get("close_date"), starting_close_date(stage, today)),
    }
    added = insert(deals).values(**row, position=0, created_at=now, updated_at=now)
    deal_id = conn.execute(added.returning(deals.c.id)).scalar_one()
    _place(conn, deal_id, stage, TOP)
    if stage == "Won":
        _win(conn, row["main_contact_id"], row["name"], now)
    return deal_id


def update_deal(
    conn: Connection, deal_id: int, changes: dict, *, now: datetime, today: date, before_id: int | None | object = TOP
) -> None:
    """Saves changes to a deal.

    before_id only matters to the board: the deal goes just above that one, or at the bottom for None.
    """
    deal = conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().first()
    if deal is None:
        raise Missing("deal")
    changes = dict(changes)
    stage = changes.get("stage", deal["stage"])
    moved = stage != deal["stage"]
    if moved:
        changes.setdefault("probability", USUAL_PROBABILITY[stage])
        if not is_open(stage):
            changes.setdefault("close_date", today)
    if changes:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**changes, updated_at=now))
    if moved or before_id is not TOP:
        _place(conn, deal_id, stage, before_id)
    if moved:
        conn.execute(insert(activities).values(**stage_change_entry(deal_id, deal["stage"], stage, now)))
        if stage == "Won":
            saved = {**deal, **changes}
            _win(conn, saved["main_contact_id"], saved["name"], now)


def _win(conn: Connection, contact_id: int | None, deal_name: str, now: datetime) -> None:
    if contact_id is None:
        return
    status = conn.scalar(select(contacts.c.status).where(contacts.c.id == contact_id))
    if status is not None and status != "Customer":
        conn.execute(update(contacts).where(contacts.c.id == contact_id).values(status="Customer", updated_at=now))
        conn.execute(insert(activities).values(**customer_entry(contact_id, now, deal_name)))


def _place(conn: Connection, deal_id: int, stage: str, before_id: int | None | object) -> None:
    """Puts a deal in its column and renumbers the column, including the cards the board hides."""
    column = conn.execute(
        select(deals.c.id, deals.c.position)
        .where(deals.c.stage == stage, deals.c.id != deal_id)
        .order_by(deals.c.position, deals.c.id)
    ).all()
    order = [row.id for row in column]
    if before_id is TOP:
        order.insert(0, deal_id)
    elif before_id is None:
        order.append(deal_id)
    elif before_id in order:
        order.insert(order.index(before_id), deal_id)
    else:
        raise Rejected("The board has changed since it was loaded. Try the move again.")
    before = {row.id: row.position for row in column}
    changed = [{"deal": id, "place": place} for place, id in enumerate(order) if before.get(id) != place]
    conn.execute(update(deals).where(deals.c.id == bindparam("deal")).values(position=bindparam("place")), changed)


def _first(value, otherwise):
    return otherwise if value is None else value
