import pytest


@pytest.fixture
def records(api):
    organization = api.organization(industry="Logistics")
    contact = api.contact(organization_id=organization)
    deal = api.deal(organization_id=organization, main_contact_id=contact)
    return {"organizations": organization, "contacts": contact, "deals": deal, "activities": api.log(deal_id=deal)}


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals"])
def test_records_can_be_listed_read_changed_and_deleted(client, api, records, kind):
    id = records[kind]
    page = api.get(f"/{kind}")
    assert {"items", "total", "page", "page_size"} <= page.keys()
    assert [row["id"] for row in page["items"]] == [id]
    assert api.patch(f"/{kind}/{id}", name="New name")["name"] == "New name"
    assert api.get(f"/{kind}/{id}")["name"] == "New name"
    assert api.get(f"/{kind}/{id}/timeline")["items"]
    assert api.get(f"/{kind}/{id}/delete-impact")
    assert client.delete(f"/api/{kind}/{id}").status_code == 204
    assert client.get(f"/api/{kind}/{id}").status_code == 404


def test_adding_returns_the_new_record(client):
    response = client.post("/api/organizations", json={"name": "Acme"})
    assert response.status_code == 201
    assert response.json()["name"] == "Acme"


def test_a_record_shows_the_records_it_is_linked_to(api, records):
    organization = api.get(f"/organizations/{records['organizations']}")
    assert [row["name"] for row in organization["contacts"]] == ["Dana Reyes"]
    assert [row["name"] for row in organization["deals"]] == ["Acme renewal"]
    contact = api.get(f"/contacts/{records['contacts']}")
    assert contact["organization_name"] == "Acme"
    assert [row["name"] for row in contact["deals"]] == ["Acme renewal"]
    deal = api.get(f"/deals/{records['deals']}")
    assert (deal["organization_name"], deal["main_contact_name"]) == ("Acme", "Dana Reyes")


def test_the_dashboard_and_pipeline_respond(api, records):
    assert api.get("/dashboard")["open"]["count"] == 1
    assert api.get("/pipeline")["open"]["count"] == 1


@pytest.mark.parametrize(
    "method, path, body",
    [
        *(
            (method, f"/{kind}/99{rest}", body)
            for kind in ("organizations", "contacts", "deals")
            for method, rest, body in [
                ("GET", "", None),
                ("PATCH", "", {"name": "x"}),
                ("DELETE", "", None),
                ("GET", "/delete-impact", None),
                ("GET", "/timeline", None),
            ]
        ),
        ("POST", "/deals/99/move", {"stage": "Won"}),
        ("PATCH", "/activities/99", {"done": True}),
        ("DELETE", "/activities/99", None),
    ],
)
def test_a_missing_record_is_a_404(client, method, path, body):
    response = client.request(method, f"/api{path}", json=body)
    assert response.status_code == 404
    assert response.json()["message"].endswith("no longer exists")


@pytest.mark.parametrize(
    "path",
    [
        "/organizations/abc",
        "/contacts/NaN",
        "/deals/1.5",
        "/deals/abc/timeline",
        f"/deals/{10**20}",
        f"/deals/-{10**20}",
    ],
)
def test_an_address_that_is_no_record_is_a_404(client, path):
    response = client.get(f"/api{path}")
    assert response.status_code == 404
    assert response.json() == {"message": "This record doesn't exist"}


def test_a_rejected_request_has_a_message_for_each_field(client):
    response = client.post("/api/contacts", json={"name": "", "email": "nope", "status": "Friend"})
    assert response.status_code == 422
    assert response.json()["fields"] == {
        "name": "Enter a name",
        "email": "Enter an email address like name@example.com",
        "status": "Choose a status",
    }


def test_a_link_to_a_deleted_record_is_rejected(client):
    body = {"name": "Renewal", "value": 1, "organization_id": 99}
    assert client.post("/api/deals", json=body).json()["fields"] == {
        "organization_id": "This organization no longer exists"
    }


def test_a_rejected_change_saves_nothing(client, api, records):
    path = f"/deals/{records['deals']}"
    assert client.patch(f"/api{path}", json={"name": "New", "value": -1}).status_code == 422
    assert api.get(path)["name"] == "Acme renewal"


def test_industries_in_use(api):
    for industry in ("Retail", "Logistics", "Retail", None):
        api.organization(industry=industry)
    assert api.get("/industries") == ["Logistics", "Retail"]


def test_the_organizations_contacts_come_first_for_the_picker(api):
    acme = api.organization()
    api.contact("Ann")
    api.contact("Zoe", organization_id=acme)
    api.contact("Mia", organization_id=acme)
    names = [row["name"] for row in api.get("/contacts", organization_first=acme)["items"]]
    assert names == ["Mia", "Zoe", "Ann"]
