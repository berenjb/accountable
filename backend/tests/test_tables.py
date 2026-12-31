import pytest

from conftest import days


def names(api, kind, **params):
    return [row["name"] for row in api.get(f"/{kind}", **params)["items"]]


def test_organizations_search(api):
    api.organization("Acme", industry="Logistics", website="route.example")
    api.organization("Other")
    for text in ("cm", "LOGIS", "Route.ex", "  acme "):
        assert names(api, "organizations", search=text) == ["Acme"]
    assert names(api, "organizations", search="") == ["Acme", "Other"]


def test_contacts_search(api):
    acme = api.organization("Acme")
    fields = {"email": "dr@mail.example", "phone": "(212) 555-0147", "job_title": "Buyer", "organization_id": acme}
    api.contact("Dana", **fields)
    api.contact("Other")
    for text in ("dan", "DR@MAIL", "555-01", "buy", "acme"):
        assert names(api, "contacts", search=text) == ["Dana"]


def test_deals_search(api):
    acme = api.organization("Acme")
    api.deal("Renewal", organization_id=acme, main_contact_id=api.contact("Dana"))
    api.deal("Other", organization_id=api.organization("Beta"))
    for text in ("renew", "ACME", "dana"):
        assert names(api, "deals", search=text) == ["Renewal"]


def test_search_takes_symbols_as_plain_text(api):
    for name in ("50% off", "500 off", "a_b", "axb", "c\\d"):
        api.organization(name)
    assert names(api, "organizations", search="50%") == ["50% off"]
    assert names(api, "organizations", search="a_b") == ["a_b"]
    assert names(api, "organizations", search="\\") == ["c\\d"]


def test_search_ignores_case_in_every_language(api):
    api.organization("ÉCLAIR")
    assert names(api, "organizations", search="éclair") == ["ÉCLAIR"]


def check_sort(api, kind, column, expected):
    """Ascending as given, then reversed. Blank ones, whose names start with "blank", stay last."""
    blanks = [name for name in expected if name.startswith("blank")]
    filled = expected[: len(expected) - len(blanks)]
    assert names(api, kind, sort=column) == expected
    assert names(api, kind, sort=column, dir="desc") == filled[::-1] + blanks


@pytest.mark.parametrize(
    "column, expected",
    [
        ("name", ["alpha", "Beta", "blank", "Gamma"]),
        ("industry", ["Beta", "alpha", "Gamma", "blank"]),
        ("website", ["Gamma", "Beta", "alpha", "blank"]),
    ],
)
def test_organizations_sort_by_text(api, column, expected):
    api.organization("Gamma", industry="zoo", website="a.example")
    api.organization("alpha", industry="Mining", website="c.example")
    api.organization("Beta", industry="art", website="b.example")
    api.organization("blank")
    if column == "name":
        assert names(api, "organizations") == expected
        assert names(api, "organizations", dir="desc") == expected[::-1]
    else:
        check_sort(api, "organizations", column, expected)


def test_organizations_sort_by_their_counts(api):
    few, many, none = api.organization("few"), api.organization("many"), api.organization("none")
    api.contact(organization_id=few)
    for _ in range(2):
        api.contact(organization_id=many)
        api.deal(organization_id=many, value=10)
    api.deal(organization_id=few, value=500)
    api.deal(organization_id=none, value=900, stage="Won")
    check_sort(api, "organizations", "contacts", ["none", "few", "many"])
    check_sort(api, "organizations", "open_deals", ["none", "few", "many"])
    check_sort(api, "organizations", "open_value", ["none", "many", "few"])
    row = api.get("/organizations", search="many")["items"][0]
    assert (row["contacts"], row["open_deals"], row["open_value"]) == (2, 2, 20)


@pytest.mark.parametrize("column", ["organization", "job_title", "email", "phone"])
def test_contacts_sort(api, column):
    first, second = api.organization("alpha"), api.organization("Beta")
    api.contact("b", organization_id=second, job_title="Buyer", email="Z@x.example", phone="2")
    api.contact("a", organization_id=first, job_title="agent", email="b@x.example", phone="1")
    api.contact("blank")
    check_sort(api, "contacts", column, ["a", "b", "blank"])


def test_contacts_sort_by_status_in_order(api):
    for status in ("Customer", "Lead", "Qualified"):
        api.contact(status, status=status)
    check_sort(api, "contacts", "status", ["Lead", "Qualified", "Customer"])


@pytest.mark.parametrize("column", ["organization", "main_contact", "stage", "value", "probability", "close_date"])
def test_deals_sort(api, column):
    first, second = api.organization("alpha"), api.organization("Beta")
    ann, bob = api.contact("ann"), api.contact("Bob")
    # By name, New would come after Lost
    api.deal(
        "b", organization_id=second, main_contact_id=bob, stage="Lost", value=20, probability=9, close_date=days(9)
    )
    api.deal("a", organization_id=first, main_contact_id=ann, stage="New", value=3, probability=1, close_date=days(-9))
    check_sort(api, "deals", column, ["a", "b"])


def test_a_deal_without_a_main_contact_sorts_last(api):
    api.deal("blank")
    api.deal("a", main_contact_id=api.contact())
    check_sort(api, "deals", "main_contact", ["a", "blank"])


def test_an_unknown_sort_is_rejected(client):
    assert client.get("/api/deals", params={"sort": "secret"}).status_code == 422
    assert client.get("/api/deals", params={"dir": "sideways"}).status_code == 422
    assert client.get("/api/deals", params={"page": 0}).status_code == 422


def test_pages_cover_every_row_once_even_with_ties(api):
    for _ in range(60):
        api.organization("Same")
    for direction in ("asc", "desc"):
        pages = [api.get("/organizations", page=page, dir=direction) for page in (1, 2, 3)]
        assert [len(page["items"]) for page in pages] == [25, 25, 10]
        assert {page["total"] for page in pages} == {60}
        assert len({row["id"] for page in pages for row in page["items"]}) == 60
    assert len(api.get("/organizations", page_size=50)["items"]) == 50


def test_a_page_past_the_end_shows_the_last_one(api):
    for _ in range(26):
        api.organization()
    page = api.get("/organizations", page=9)
    assert (page["page"], len(page["items"])) == (2, 1)
    assert api.get("/organizations", page=9, search="nothing like it")["page"] == 1


def test_status_filter_and_counts(api):
    for name, status in (("Ann", "Lead"), ("Bob", "Lead"), ("Cat", "Customer")):
        api.contact(name, status=status)
    page = api.get("/contacts", status="Lead")
    assert [row["name"] for row in page["items"]] == ["Ann", "Bob"]
    assert page["total"] == 2
    assert page["status_counts"] == {"All": 3, "Lead": 2, "Qualified": 0, "Customer": 1}
    # The counts say what each filter would show, so they follow the search
    page = api.get("/contacts", status="Lead", search="cat")
    assert page["items"] == []
    assert page["status_counts"] == {"All": 1, "Lead": 0, "Qualified": 0, "Customer": 1}
