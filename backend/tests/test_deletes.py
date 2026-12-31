import pytest


@pytest.fixture
def world(api):
    """Two organizations with a contact and a deal each, where each contact also has a deal at the other one."""
    ids = {}
    for name in ("acme", "beta"):
        ids[name] = api.organization(name)
        ids[f"{name} contact"] = api.contact(name, organization_id=ids[name])
        api.log(f"on {name} contact", contact_id=ids[f"{name} contact"])
    for name, other in (("acme", "beta"), ("beta", "acme")):
        ids[f"{name} deal"] = api.deal(name, organization_id=ids[name], main_contact_id=ids[f"{other} contact"])
        api.log(f"on {name} deal", deal_id=ids[f"{name} deal"])
        api.log(f"also on {name} deal", deal_id=ids[f"{name} deal"])
    return ids


def left(api):
    names = {
        kind: [row["name"] for row in api.get(f"/{kind}")["items"]] for kind in ("organizations", "contacts", "deals")
    }
    return {**names, "activities": sorted(entry["description"] for entry in api.get("/dashboard")["recent"])}


def test_deleting_an_organization(api, world):
    path = f"/organizations/{world['acme']}"
    assert api.get(f"{path}/delete-impact") == {"contacts": 1, "deals": 1, "activities": 2}
    api.delete(path)
    assert left(api) == {
        "organizations": ["beta"],
        "contacts": ["acme", "beta"],
        "deals": ["beta"],
        "activities": ["also on beta deal", "on acme contact", "on beta contact", "on beta deal"],
    }
    assert api.get(f"/contacts/{world['acme contact']}")["organization_id"] is None


def test_deleting_a_contact(api, world):
    path = f"/contacts/{world['acme contact']}"
    assert api.get(f"{path}/delete-impact") == {"deals": 1, "activities": 1}
    api.delete(path)
    assert left(api) == {
        "organizations": ["acme", "beta"],
        "contacts": ["beta"],
        "deals": ["acme", "beta"],
        "activities": ["also on acme deal", "also on beta deal", "on acme deal", "on beta contact", "on beta deal"],
    }
    assert api.get(f"/deals/{world['beta deal']}")["main_contact_id"] is None


def test_deleting_a_deal(api, world):
    path = f"/deals/{world['acme deal']}"
    assert api.get(f"{path}/delete-impact") == {"activities": 2}
    api.delete(path)
    assert left(api) == {
        "organizations": ["acme", "beta"],
        "contacts": ["acme", "beta"],
        "deals": ["beta"],
        "activities": ["also on beta deal", "on acme contact", "on beta contact", "on beta deal"],
    }


def test_nothing_linked(api):
    assert api.get(f"/organizations/{api.organization()}/delete-impact") == {
        "contacts": 0,
        "deals": 0,
        "activities": 0,
    }
