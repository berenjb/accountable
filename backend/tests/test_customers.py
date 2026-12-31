import pytest


@pytest.fixture
def dana(api):
    return api.contact("Dana Reyes")


def status(api, contact):
    return api.get(f"/contacts/{contact}")["status"]


@pytest.mark.parametrize(
    "win",
    [
        lambda api, id: api.post(f"/deals/{id}/move", stage="Won"),
        lambda api, id: api.patch(f"/deals/{id}", stage="Won"),
    ],
)
def test_a_won_deal_makes_its_main_contact_a_customer(api, dana, win):
    deal = api.deal(main_contact_id=dana)
    win(api, deal)
    assert status(api, dana) == "Customer"
    # The deal's own entry shows here too, because Dana is its main contact
    assert api.timeline("contacts", dana) == [
        "Became a customer when Acme renewal was won",
        "Moved from New to Won",
    ]


def test_a_deal_added_as_won(api, dana):
    api.deal(main_contact_id=dana, stage="Won")
    assert status(api, dana) == "Customer"
    assert api.timeline("contacts", dana) == ["Became a customer when Acme renewal was won"]


def test_the_contact_and_name_saved_with_the_win_are_used(api, dana):
    lee = api.contact("Lee")
    deal = api.deal(main_contact_id=dana)
    api.patch(f"/deals/{deal}", stage="Won", main_contact_id=lee, name="Big one")
    assert (status(api, dana), status(api, lee)) == ("Lead", "Customer")
    assert api.timeline("contacts", lee)[0] == "Became a customer when Big one was won"


def test_set_by_hand(api, dana):
    api.patch(f"/contacts/{dana}", status="Customer")
    api.patch(f"/contacts/{dana}", status="Customer", phone="555")
    assert api.timeline("contacts", dana) == ["Became a customer"]


def test_added_as_a_customer(api):
    assert api.timeline("contacts", api.contact(status="Customer")) == ["Became a customer"]


def test_other_statuses_add_no_entry(api, dana):
    api.patch(f"/contacts/{dana}", status="Qualified")
    assert api.timeline("contacts", dana) == []


def test_a_deal_without_a_main_contact_can_be_won(api):
    deal = api.deal()
    api.patch(f"/deals/{deal}", stage="Won")
    assert api.timeline("deals", deal) == ["Moved from New to Won"]


def test_someone_who_is_already_a_customer_gets_no_second_entry(api, dana):
    api.deal(main_contact_id=dana, stage="Won")
    api.deal("Second", main_contact_id=dana, stage="Won")
    assert api.timeline("contacts", dana) == ["Became a customer when Acme renewal was won"]


def test_leaving_won_does_not_undo_it(api, dana):
    deal = api.deal(main_contact_id=dana, stage="Won")
    api.patch(f"/deals/{deal}", stage="Proposal")
    assert status(api, dana) == "Customer"
