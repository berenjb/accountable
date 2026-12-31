"""The board: one column of deals per stage, with totals."""

from collections.abc import Mapping, Sequence
from datetime import date

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import Connection

from app import clock
from app.crm import stages
from app.crm.deals import Deal, rows, with_late
from app.crm.fields import RecordId, Stage
from app.crm.tables import OPEN_STAGES, STAGES, deals
from app.db import Read, Write

router = APIRouter(prefix="/api")


class Totals(BaseModel):
    count: int
    value: int
    expected: float


class Column(Totals):
    stage: str
    cards: list[Deal]


class Board(BaseModel):
    open: Totals
    columns: list[Column]


class Move(BaseModel):
    stage: Stage
    before_id: int | None = None
    """The deal to go just above, or nothing for the bottom of the column."""


def totals(cards: Sequence[Mapping]) -> dict:
    return {
        "count": len(cards),
        "value": sum(card["value"] for card in cards),
        "expected": sum(card["value"] * card["probability"] for card in cards) / 100,
    }


def fetch_board(conn: Connection, today: date) -> dict:
    query = rows.where(stages.on_board(today)).order_by(deals.c.position, deals.c.id)
    cards = [with_late(row, today) for row in conn.execute(query).mappings()]
    columns = {stage: [card for card in cards if card["stage"] == stage] for stage in STAGES}
    return {
        "open": totals([card for stage in OPEN_STAGES for card in columns[stage]]),
        "columns": [{"stage": stage, "cards": held, **totals(held)} for stage, held in columns.items()],
    }


@router.get("/pipeline", response_model=Board)
def read_board(conn: Read):
    return fetch_board(conn, clock.today())


@router.post("/deals/{id}/move", response_model=Board)
def move_deal(conn: Write, id: RecordId, body: Move):
    """Moves a deal, and returns the whole board so the browser can replace its own figures."""
    today = clock.today()
    stages.update_deal(conn, id, {"stage": body.stage}, now=clock.now(), today=today, before_id=body.before_id)
    return fetch_board(conn, today)
