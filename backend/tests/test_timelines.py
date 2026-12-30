from datetime import timedelta, timezone

import pytest

from conftest import NOW, days


@pytest.fixture
def acme(api):
    return api.organization()


def test_entries_say_what_they_were_logged_on(api, acme):
    dana = api.contact(organization_id=acme)
    deal = api.deal(organization_id=acme, main_contact_id=dana)
    api.log("on the deal", deal_id=deal)
    api.log("on dana", contact_id=dana)
    on_dana, on_deal = api.get(f"/contacts/{dana}/timeline")["items"]
    assert (on_dana["contact_id"], on_dana["contact_name"], on_dana["deal_id"]) == (dana, "Dana Reyes", None)
    assert (on_deal["deal_id"], on_deal["deal_name"], on_deal["contact_id"]) == (deal, "Acme renewal", None)


def test_who_sees_what(api, acme):
    dana, lee = api.contact(organization_id=acme), api.contact("Lee", organization_id=acme)
    outsider = api.contact("Outsider")
    first = api.deal(organization_id=acme, main_contact_id=dana)
    second = api.deal(organization_id=acme, main_contact_id=outsider)
    api.log("dana", contact_id=dana)
    api.log("first", deal_id=first)
    api.log("second", deal_id=second)
    api.log("outsider", contact_id=outsider)
    assert api.timeline("deals", first) == ["first"]
    assert api.timeline("contacts", dana) == ["first", "dana"]
    assert api.timeline("contacts", lee) == []
    assert api.timeline("contacts", outsider) == ["outsider", "second"]
    # Dana's deal and Dana both belong to Acme, and still nothing appears twice
    assert api.timeline("organizations", acme) == ["second", "first", "dana"]


def test_newest_first_by_when_it_happened(api):
    dana = api.contact()
    api.log("today", contact_id=dana)
    api.log("last week", contact_id=dana, occurred_at=f"{days(-7)}T09:00:00Z")
    yesterday = (NOW - timedelta(days=1)).astimezone(timezone(timedelta(hours=-5)))
    api.log("yesterday", contact_id=dana, occurred_at=yesterday.isoformat())
    api.log("also today", contact_id=dana)
    assert api.timeline("contacts", dana) == ["also today", "today", "yesterday", "last week"]


def test_times_are_kept_whatever_zone_they_came_from(api):
    dana = api.contact()
    api.log(contact_id=dana, occurred_at="2026-03-01T23:30:00-05:00")
    assert api.get(f"/contacts/{dana}/timeline")["items"][0]["occurred_at"] == "2026-03-02T04:30:00Z"


def test_changing_the_main_contact_moves_the_history(api, acme):
    dana, lee = api.contact(), api.contact("Lee")
    deal = api.deal(organization_id=acme, main_contact_id=dana)
    api.log("old news", deal_id=deal)
    api.patch(f"/deals/{deal}", main_contact_id=lee)
    assert api.timeline("contacts", dana) == []
    assert api.timeline("contacts", lee) == ["old news"]


def test_older_entries_come_50_at_a_time(api):
    dana = api.contact()
    # All at the same moment, which is the hardest case for splitting them into pages
    for number in range(120):
        api.log(str(number), contact_id=dana, occurred_at=NOW.isoformat())
    seen, before, sizes = [], None, []
    while True:
        page = api.get(f"/contacts/{dana}/timeline", **({"before": before} if before else {}))
        seen += [entry["description"] for entry in page["items"]]
        sizes.append(len(page["items"]))
        before = page["next"]
        if before is None:
            break
    assert sizes == [50, 50, 20]
    assert seen == [str(number) for number in reversed(range(120))]


@pytest.mark.parametrize("before", ["nonsense", "1|2|3", "2026-01-01|5"])
def test_a_place_that_makes_no_sense_is_rejected(client, api, before):
    path = f"/api/contacts/{api.contact()}/timeline"
    assert client.get(path, params={"before": before}).status_code == 422
