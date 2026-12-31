import pytest

from app.crm.dashboard import last_12_months
from conftest import TODAY, days


@pytest.fixture
def add(api):
    acme = api.organization()
    return lambda stage, value, close=None, **fields: api.deal(
        organization_id=acme, stage=stage, value=value, close_date=close, **fields
    )


@pytest.fixture
def small_data_set(add):
    # Today is Mar 12, 2026, so the 12 months start on Apr 1, 2025
    add("Won", 100, "2026-03-01")
    add("Won", 200, "2026-03-12")
    add("Won", 40, "2026-02-28")
    add("Won", 7, "2025-12-31")
    add("Won", 3, "2025-04-01")
    add("Won", 5_000, "2025-03-31")
    add("Won", 6_000, "2026-04-01")
    add("Lost", 9_000, "2026-03-05")
    add("New", 1_000)
    add("New", 500, probability=50)
    add("Qualified", 2_000)
    add("Negotiation", 4_000, close=days(-5))


def test_won_by_month(api, small_data_set):
    months = api.get("/dashboard")["months"]
    assert [month["month"] for month in months] == [
        "2025-04-01",
        "2025-05-01",
        "2025-06-01",
        "2025-07-01",
        "2025-08-01",
        "2025-09-01",
        "2025-10-01",
        "2025-11-01",
        "2025-12-01",
        "2026-01-01",
        "2026-02-01",
        "2026-03-01",
    ]
    assert [month["value"] for month in months] == [3, 0, 0, 0, 0, 0, 0, 0, 7, 0, 40, 300]
    assert [month["count"] for month in months] == [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 2]


def test_open_pipeline_and_expected_revenue(api, small_data_set):
    # 1,000 at 10%, 500 at 50%, 2,000 at 25% and 4,000 at 75%
    assert api.get("/dashboard")["open"] == {"count": 4, "value": 7_500, "expected": 3_850}


def test_funnel(api, small_data_set):
    # Won in the last 12 months comes to 350 across 5 deals, and each stage adds its own open deals
    assert api.get("/dashboard")["funnel"] == [
        {"stage": "New", "value": 7_850, "count": 9},
        {"stage": "Qualified", "value": 6_350, "count": 7},
        {"stage": "Proposal", "value": 4_350, "count": 6},
        {"stage": "Negotiation", "value": 4_350, "count": 6},
        {"stage": "Won", "value": 350, "count": 5},
    ]


def test_the_funnel_always_narrows(api, add):
    for stage, value in (("New", 1), ("Qualified", 10), ("Proposal", 5), ("Negotiation", 900), ("Won", 2)):
        add(stage, value)
    values = [step["value"] for step in api.get("/dashboard")["funnel"]]
    assert values == sorted(values, reverse=True) == [918, 917, 907, 902, 2]


def test_winning_a_deal_changes_the_figures(api, add):
    id = add("Negotiation", 800)
    api.post(f"/deals/{id}/move", stage="Won")
    data = api.get("/dashboard")
    assert data["months"][-1] == {"month": "2026-03-01", "value": 800, "count": 1}
    assert data["open"] == {"count": 0, "value": 0, "expected": 0}


def test_recent_activity_is_the_10_newest(api):
    dana = api.contact()
    for number in range(12):
        api.log(str(number), contact_id=dana)
    recent = api.get("/dashboard")["recent"]
    assert [entry["description"] for entry in recent] == [str(number) for number in range(11, 1, -1)]
    assert recent[0]["contact_name"] == "Dana Reyes"


def test_empty(api):
    data = api.get("/dashboard")
    assert len(data["months"]) == 12
    assert data["funnel"][0] == {"stage": "New", "value": 0, "count": 0}
    assert data["recent"] == []


def test_the_months_in_january():
    months = last_12_months(TODAY.replace(month=1, day=31))
    assert (months[0].isoformat(), months[-1].isoformat()) == ("2025-02-01", "2026-01-01")
