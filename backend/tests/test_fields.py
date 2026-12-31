import pytest

from conftest import days

VALID = {
    "organizations": {"name": "Acme"},
    "contacts": {"name": "Dana"},
    "deals": {"name": "Renewal", "value": 1000},
    "activities": {"kind": "Note", "description": "Hello"},
}


@pytest.fixture
def send(client, api):
    """Adds a valid record with some fields changed, and returns the response."""
    links = {"deals": {"organization_id": api.organization()}, "activities": {"contact_id": api.contact()}}
    return lambda table, **fields: client.post(f"/api/{table}", json={**VALID[table], **links.get(table, {}), **fields})


@pytest.mark.parametrize(
    "kind, field, value, message",
    [
        *(
            (kind, "name", value, "Enter a name")
            for kind in ("organizations", "contacts", "deals")
            for value in (None, "", "  ")
        ),
        *((kind, "name", "x" * 201, "Use 200 characters or fewer") for kind in ("organizations", "contacts", "deals")),
        *(
            ("contacts", "email", value, "Enter an email address like name@example.com")
            for value in ("dana", "dana@", "@example.com", "dana@example", "a b@example.com", "dana@example..com")
        ),
        *(
            ("organizations", "website", value, "Enter a web address like example.com")
            for value in (
                "acme",
                "javascript:alert(1)",
                "javascript://acme.com/%0aalert(1)",
                "ftp://acme.com",
                "acme .com",
                "https://",
                "acme.com:99999",
                "acme.com:port",
            )
        ),
        ("contacts", "status", "Friend", "Choose a status"),
        ("deals", "organization_id", None, "Choose an organization"),
        ("deals", "stage", "Paused", "Choose a stage"),
        ("deals", "value", None, "Enter a value"),
        *(
            ("deals", "value", value, "Enter whole dollars, from 0 to 100,000,000")
            for value in (-1, 100_000_001, 9.99, "ten", True)
        ),
        *(("deals", "probability", value, "Enter a whole percent, from 0 to 100") for value in (-1, 101, 5.5)),
        ("deals", "close_date", "2026-02-30", "Enter a date"),
        ("activities", "kind", "Meeting", "Choose note, call or email"),
        ("activities", "description", " ", "Enter a description"),
        ("activities", "description", "x" * 5001, "Use 5,000 characters or fewer"),
        ("activities", "occurred_at", "soon", "Enter a date and time"),
        ("activities", "follow_up_date", "soon", "Enter a date"),
    ],
)
def test_messages(send, kind, field, value, message):
    response = send(kind, **{field: value})
    assert response.status_code == 422, response.text
    assert response.json()["fields"] == {field: message}


@pytest.mark.parametrize(
    "kind, field, value",
    [
        ("organizations", "name", "x" * 200),
        ("contacts", "email", "dana.reyes+work@mail.example.com"),
        ("deals", "value", 0),
        ("deals", "value", 100_000_000),
        ("deals", "probability", 0),
        ("deals", "probability", 100),
        ("activities", "description", "x" * 5000),
        ("activities", "description", "Two\nlines"),
    ],
)
def test_values_at_the_limits_are_fine(send, kind, field, value):
    assert send(kind, **{field: value}).json()[field] == value


def test_everything_missing_is_reported_at_once(client):
    assert client.post("/api/deals", json={}).json()["fields"] == {
        "name": "Enter a name",
        "organization_id": "Choose an organization",
        "value": "Enter a value",
    }


def test_a_required_field_cannot_be_emptied(client, api):
    id = api.deal()
    for field, message in (("name", "Enter a name"), ("close_date", "Enter a date"), ("value", "Enter a value")):
        assert client.patch(f"/api/deals/{id}", json={field: None}).json()["fields"] == {field: message}


@pytest.mark.parametrize(
    "typed, saved",
    [
        ("acme.com", "https://acme.com"),
        ("http://acme.com", "http://acme.com"),
        (" www.acme.com/a?b=c ", "https://www.acme.com/a?b=c"),
        ("acme.com:8080", "https://acme.com:8080"),
        ("", None),
        ("acme.com/?u=http://x.com", "https://acme.com/?u=http://x.com"),
        ("HTTP://acme.com", "HTTP://acme.com"),
    ],
)
def test_website(send, typed, saved):
    assert send("organizations", website=typed).json()["website"] == saved


def test_spaces_are_trimmed_and_blanks_are_empty(send):
    contact = send("contacts", name=" Dana ", phone="  ", job_title="").json()
    assert (contact["name"], contact["phone"], contact["job_title"]) == ("Dana", None, None)


def test_a_contact_starts_as_a_lead(send):
    assert send("contacts").json()["status"] == "Lead"


def test_a_deal_starts_as_new(send):
    assert send("deals").json()["stage"] == "New"


@pytest.mark.parametrize(
    "stage, probability, close",
    [
        ("New", 10, 30),
        ("Qualified", 25, 30),
        ("Proposal", 50, 30),
        ("Negotiation", 75, 30),
        ("Won", 100, 0),
        ("Lost", 0, 0),
    ],
)
def test_starting_values_for_each_stage(send, stage, probability, close):
    deal = send("deals", stage=stage).json()
    assert (deal["probability"], deal["close_date"]) == (probability, days(close))


def test_starting_values_can_be_replaced(send):
    deal = send("deals", probability=0, close_date=days(3)).json()
    assert (deal["probability"], deal["close_date"]) == (0, days(3))
