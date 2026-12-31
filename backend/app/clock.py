"""The one place that reads the time, so tests can replace it."""

from datetime import UTC, date, datetime


def now() -> datetime:
    return datetime.now(UTC)


def today() -> date:
    """The date on this computer, in its own time zone."""
    return now().astimezone().date()
