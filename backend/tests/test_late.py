from datetime import datetime

import pytest

from app import clock
from conftest import days


@pytest.mark.parametrize(
    "stage, close, late",
    [
        ("New", -1, True),
        ("Negotiation", -1, True),
        ("New", 0, False),
        ("New", 1, False),
        ("Won", -1, False),
        ("Lost", -1, False),
    ],
)
def test_late(api, stage, close, late):
    organization = api.organization()
    contact = api.contact()
    id = api.deal(organization_id=organization, main_contact_id=contact, stage=stage, close_date=days(close))
    assert api.get(f"/deals/{id}")["late"] is late
    assert api.get("/deals")["items"][0]["late"] is late
    assert api.column(stage)["cards"][0]["late"] is late
    assert api.get(f"/organizations/{organization}")["deals"][0]["late"] is late
    assert api.get(f"/contacts/{contact}")["deals"][0]["late"] is late


def test_a_deal_becomes_late_at_midnight_on_this_computer(api, monkeypatch):
    id = api.deal(close_date="2026-03-31")
    monkeypatch.setattr(clock, "now", lambda: datetime(2026, 3, 31, 23, 59).astimezone())
    assert api.get(f"/deals/{id}")["late"] is False
    monkeypatch.setattr(clock, "now", lambda: datetime(2026, 4, 1, 0, 1).astimezone())
    assert api.get(f"/deals/{id}")["late"] is True
