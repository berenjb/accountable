"""The checks on each field, with the message people see when one fails."""

import re
from datetime import date, datetime
from typing import Annotated, Any
from urllib.parse import urlsplit

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field
from pydantic_core import PydanticCustomError
from sqlalchemy import Connection, Table, select

from app.crm.tables import LOGGED_KINDS, STAGES, STATUSES
from app.errors import Rejected

MAX_NAME = 200
MAX_DESCRIPTION = 5_000
MAX_VALUE = 100_000_000
MAX_ID = 2**63 - 1  # The largest number the database can look up


class Complete(BaseModel):
    """For adding a record: fields that were left out are checked too, so required ones are reported.

    Changes are checked without this, and only the fields that were sent are saved.
    """

    model_config = ConfigDict(validate_default=True)


def _error(message: str) -> PydanticCustomError:
    return PydanticCustomError("field", message)


def _clean(value: Any) -> str | None:
    if value is not None and not isinstance(value, str):
        raise _error("Enter some text")
    return (value or "").strip() or None


def _required(message: str, limit: int):
    def check(value: Any) -> str:
        text = _clean(value)
        if text is None:
            raise _error(message)
        if len(text) > limit:
            raise _error(f"Use {limit:,} characters or fewer")
        return text

    return BeforeValidator(check)


def _email(value: Any) -> str | None:
    text = _clean(value)
    if text and not re.fullmatch(r"[^@\s]+@[^@\s.]+(\.[^@\s.]+)+", text):
        raise _error("Enter an email address like name@example.com")
    return text


def _website(value: Any) -> str | None:
    text = _clean(value)
    if text is None:
        return None
    # Only at the start: an address can have another one inside it
    if not re.match(r"[a-z][a-z0-9+.-]*://", text, re.IGNORECASE):
        text = f"https://{text}"
    try:
        parts = urlsplit(text)
        parts.port  # Reading it checks it
        good = parts.scheme in ("http", "https") and re.fullmatch(r"[^\s.]+(\.[^\s.]+)+", parts.hostname or "")
    except ValueError:
        good = False
    if not good or re.search(r"\s", text):
        raise _error("Enter a web address like example.com")
    return text


def _choice(message: str, options: tuple[str, ...]):
    def check(value: Any) -> str:
        if value not in options:
            raise _error(message)
        return value

    return BeforeValidator(check)


def _whole(missing: str, wrong: str, high: int):
    def check(value: Any) -> int:
        if value is None:
            raise _error(missing)
        if type(value) is not int or not 0 <= value <= high:
            raise _error(wrong)
        return value

    return BeforeValidator(check)


def _day(value: Any) -> date | None:
    if value is None or type(value) is date:
        return value
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError):
        raise _error("Enter a date") from None


def _required_day(value: Any) -> date:
    if value is None:
        raise _error("Enter a date")
    return _day(value)


def _moment(value: Any) -> datetime:
    try:
        moment = datetime.fromisoformat(value)
    except (TypeError, ValueError):
        raise _error("Enter a date and time") from None
    if moment.tzinfo is None:
        raise _error("Enter a date and time with its time zone")
    return moment


def _record(message: str):
    def check(value: Any) -> int:
        if type(value) is not int:
            raise _error(message)
        return value

    return BeforeValidator(check)


Name = Annotated[str, _required("Enter a name", MAX_NAME)]
Description = Annotated[str, _required("Enter a description", MAX_DESCRIPTION)]
OptionalText = Annotated[str | None, BeforeValidator(_clean)]
Email = Annotated[str | None, BeforeValidator(_email)]
Website = Annotated[str | None, BeforeValidator(_website)]
Status = Annotated[str, _choice("Choose a status", STATUSES)]
Stage = Annotated[str, _choice("Choose a stage", STAGES)]
Kind = Annotated[str, _choice("Choose note, call or email", LOGGED_KINDS)]
Value = Annotated[
    int, _whole("Enter a value", f"Enter whole dollars, from 0 to {MAX_VALUE:,}", MAX_VALUE)
]
Probability = Annotated[
    int, _whole("Enter a probability", "Enter a whole percent, from 0 to 100", 100)
]
Day = Annotated[date, BeforeValidator(_required_day)]
OptionalDay = Annotated[date | None, BeforeValidator(_day)]
Moment = Annotated[datetime, BeforeValidator(_moment)]
RecordId = Annotated[int, Field(ge=1, le=MAX_ID)]
"""The id in an address."""
OrganizationId = Annotated[int, _record("Choose an organization")]


def check_exists(conn: Connection, table: Table, values: dict, field: str, record: str) -> None:
    """Rejects a link to a record that has been deleted."""
    id = values.get(field)
    if id is not None and conn.scalar(select(table.c.id).where(table.c.id == id)) is None:
        raise Rejected(**{field: f"This {record} no longer exists"})
