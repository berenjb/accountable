"""The search, sort and paging shared by every table."""

from collections.abc import Sequence
from typing import Literal

from pydantic import BaseModel, Field
from sqlalchemy import ColumnElement, Connection, Select, func, or_, select

from app.errors import Rejected


class ListParams(BaseModel):
    search: str = ""
    sort: str = "name"
    dir: Literal["asc", "desc"] = "asc"
    page: int = Field(1, ge=1)
    page_size: int = Field(25, ge=1, le=100)


class Page[Row](BaseModel):
    items: list[Row]
    total: int
    page: int
    page_size: int


def matches(text: str, columns: list[ColumnElement]) -> ColumnElement[bool]:
    """True if any of the columns contains the text. Ignores case, and % and _ are plain text."""
    wanted = text.strip().lower()
    return or_(*(func.lower(column).contains(wanted, autoescape=True) for column in columns))


def any_case(column: ColumnElement) -> ColumnElement:
    return func.lower(column)


def fetch_page(
    conn: Connection,
    query: Select,
    params: ListParams,
    *,
    sorts: dict[str, ColumnElement],
    id: ColumnElement,
    first: Sequence[ColumnElement] = (),
) -> dict:
    """One page of rows. Blanks always come last, and ties are settled by id so that pages never overlap."""
    if params.sort not in sorts:
        raise Rejected(sort=f"Sort by one of: {', '.join(sorts)}")
    total = conn.execute(select(func.count()).select_from(query.order_by(None).subquery())).scalar_one()
    # Deleting the last row of the last page leaves it empty, so show the one before
    page = min(params.page, max(1, -(-total // params.page_size)))
    column = sorts[params.sort]
    ordered = query.order_by(*first, (column.desc() if params.dir == "desc" else column.asc()).nulls_last(), id)
    rows = conn.execute(ordered.limit(params.page_size).offset((page - 1) * params.page_size)).mappings().all()
    return {"items": rows, "total": total, "page": page, "page_size": params.page_size}
