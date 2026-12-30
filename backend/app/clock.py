"""The one place that reads the time, so tests can replace it."""

from datetime import date, datetime, timezone


def now() -> datetime:
    return datetime.now(timezone.utc)


def today() -> date:
    """The date on this computer, in its own time zone."""
    return now().astimezone().date()
