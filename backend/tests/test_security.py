import pytest

ADD = {"method": "POST", "url": "/api/organizations"}


def names(api):
    return [row["name"] for row in api.get("/organizations")["items"]]


@pytest.mark.parametrize("host", ["evil.example", "localhost.evil.example", "192.168.1.5:8000", ""])
def test_unknown_host_names_are_refused(client, host):
    assert client.get("/api/health", headers={"host": host}).status_code == 400


@pytest.mark.parametrize("host", ["localhost", "localhost:5173", "127.0.0.1:8000"])
def test_this_computer_is_let_in(client, host):
    assert client.get("/api/health", headers={"host": host, "origin": f"http://{host}"}).status_code == 200


@pytest.mark.parametrize("origin", ["https://evil.example", "http://localhost:3000", "null"])
def test_other_sites_are_refused(client, api, origin):
    assert client.request(**ADD, json={"name": "x"}, headers={"origin": origin}).status_code == 403
    assert client.get("/api/organizations", headers={"origin": origin}).status_code == 403
    assert names(api) == []


@pytest.mark.parametrize("kind", ["text/plain", "application/x-www-form-urlencoded", None])
def test_changes_must_be_json(client, api, kind):
    # Browsers let any site send these kinds without asking first
    headers = {"content-type": kind} if kind else {}
    assert client.request(**ADD, content='{"name": "x"}', headers=headers).status_code == 415
    assert names(api) == []


def test_no_other_site_is_given_permission(client):
    headers = {"origin": "https://evil.example", "access-control-request-method": "DELETE"}
    response = client.options("/api/organizations/1", headers=headers)
    assert not response.is_success
    assert "access-control-allow-origin" not in response.headers
