from datetime import UTC

import pytest

from conftest import NOW, days


def test_logged_on_exactly_one_record(client, api):
    dana, deal = api.contact(), api.deal()
    body = {"kind": "Note", "description": "Hello"}
    assert client.post("/api/activities", json=body).status_code == 422
    assert client.post("/api/activities", json={**body, "contact_id": dana, "deal_id": deal}).status_code == 422
    assert client.post("/api/activities", json={**body, "contact_id": 99}).json()["fields"] == {
        "contact_id": "This contact no longer exists"
    }


def test_it_happened_now_unless_changed(api):
    entry = api.post("/activities", kind="Call", description="Hello", contact_id=api.contact())
    assert entry["occurred_at"] == NOW.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    assert (entry["follow_up_date"], entry["done"]) == (None, False)


def test_every_field_can_be_changed(api):
    id = api.log(contact_id=api.contact())
    changes = {
        "kind": "Email",
        "description": "Changed",
        "occurred_at": "2026-03-01T09:00:00Z",
        "follow_up_date": days(2),
    }
    entry = api.patch(f"/activities/{id}", **changes)
    assert {key: entry[key] for key in changes} == changes


def test_deleting(api):
    dana = api.contact()
    api.delete(f"/activities/{api.log(contact_id=dana)}")
    assert api.timeline("contacts", dana) == []


@pytest.mark.parametrize("kind", ["Stage change", "Became a customer"])
def test_automatic_entries_cannot_be_logged_by_hand(client, api, kind):
    body = {"kind": kind, "description": "Hello", "contact_id": api.contact()}
    assert client.post("/api/activities", json=body).json()["fields"] == {"kind": "Choose note, call or email"}


def test_automatic_entries_stay_as_they_are(client, api):
    dana = api.contact()
    deal = api.deal(main_contact_id=dana)
    api.patch(f"/deals/{deal}", stage="Won")
    for entry in api.get(f"/contacts/{dana}/timeline")["items"]:
        path = f"/api/activities/{entry['id']}"
        for change in ({"description": "x"}, {"follow_up_date": days(1)}, {"done": True}):
            assert client.patch(path, json=change).status_code == 422
        assert client.delete(path).status_code == 422
    assert len(api.timeline("contacts", dana)) == 2
