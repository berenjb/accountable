"""Each rule runs through all three ways of changing a stage."""

import pytest

from conftest import days


def by_board(api, id, stage):
    api.post(f"/deals/{id}/move", stage=stage, before_id=None)


def by_edit_form(api, id, stage):
    # The form sends every field, with the probability and date it filled in for the new stage
    deal = api.get(f"/deals/{id}")
    fields = {key: deal[key] for key in ("name", "organization_id", "main_contact_id", "value")}
    usual = {"New": 10, "Qualified": 25, "Proposal": 50, "Negotiation": 75, "Won": 100, "Lost": 0}
    date = days(0) if stage in ("Won", "Lost") else deal["close_date"]
    api.patch(f"/deals/{id}", **fields, stage=stage, probability=usual[stage], close_date=date)


def by_stage_control(api, id, stage):
    api.patch(f"/deals/{id}", stage=stage)


@pytest.fixture(params=[by_board, by_edit_form, by_stage_control])
def change_stage(request, api):
    return lambda id, stage: request.param(api, id, stage)


@pytest.mark.parametrize(
    "stage, usual",
    [
        ("Qualified", 25),
        ("Proposal", 50),
        ("Negotiation", 75),
        ("Won", 100),
        ("Lost", 0),
    ],
)
def test_a_deal_takes_the_new_stages_probability(api, change_stage, stage, usual):
    id = api.deal(probability=33)
    change_stage(id, stage)
    assert api.get(f"/deals/{id}")["probability"] == usual


def test_going_back_to_new(api, change_stage):
    id = api.deal(stage="Proposal")
    change_stage(id, "New")
    assert api.get(f"/deals/{id}")["probability"] == 10


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_closing_a_deal_sets_its_close_date_to_today(api, change_stage, stage):
    id = api.deal(close_date=days(40))
    change_stage(id, stage)
    assert api.get(f"/deals/{id}")["close_date"] == days(0)


def test_moving_between_open_stages_leaves_the_date(api, change_stage):
    id = api.deal(close_date=days(40))
    change_stage(id, "Proposal")
    assert api.get(f"/deals/{id}")["close_date"] == days(40)


def test_reopening_leaves_the_date(api, change_stage):
    id = api.deal(stage="Won", close_date=days(-5))
    change_stage(id, "Proposal")
    assert api.get(f"/deals/{id}")["close_date"] == days(-5)


def test_the_change_is_in_the_timeline_and_recent_activity(api, change_stage):
    id = api.deal(stage="Proposal")
    change_stage(id, "Negotiation")
    assert api.timeline("deals", id) == ["Moved from Proposal to Negotiation"]
    assert api.get("/dashboard")["recent"][0]["description"] == "Moved from Proposal to Negotiation"


def test_the_stage_it_is_already_in_changes_nothing(api, change_stage):
    id = api.deal(stage="Proposal", probability=33, close_date=days(5))
    by_board(api, id, "Proposal")
    by_stage_control(api, id, "Proposal")
    deal = api.get(f"/deals/{id}")
    assert (deal["probability"], deal["close_date"]) == (33, days(5))
    assert api.timeline("deals", id) == []


def test_a_probability_and_date_set_in_the_same_save_are_used(api):
    id = api.deal()
    api.patch(f"/deals/{id}", stage="Won", probability=90, close_date=days(-3))
    deal = api.get(f"/deals/{id}")
    assert (deal["probability"], deal["close_date"]) == (90, days(-3))


def test_a_probability_set_by_hand_is_kept_until_the_stage_changes(api):
    id = api.deal()
    api.patch(f"/deals/{id}", probability=42)
    api.patch(f"/deals/{id}", name="Another name", value=5)
    assert api.get(f"/deals/{id}")["probability"] == 42
    api.patch(f"/deals/{id}", stage="Qualified")
    assert api.get(f"/deals/{id}")["probability"] == 25


@pytest.mark.parametrize("stage", ["New", "Proposal", "Won", "Lost"])
def test_a_new_deal_has_no_stage_change_entry(api, stage):
    assert api.timeline("deals", api.deal(stage=stage)) == []
