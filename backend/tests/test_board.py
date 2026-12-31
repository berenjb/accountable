import pytest

from conftest import days


@pytest.fixture
def acme(api):
    return api.organization()


@pytest.fixture
def add(api, acme):
    return lambda name, stage="New", **fields: api.deal(name, organization_id=acme, stage=stage, **fields)


@pytest.fixture
def move(api):
    return lambda id, stage, before=None: api.post(f"/deals/{id}/move", stage=stage, before_id=before)


def test_new_deals_go_to_the_top(api, add):
    a, b, c = add("a"), add("b"), add("c")
    assert api.cards("New") == [c, b, a]


def test_drops_at_the_top_middle_and_bottom_of_another_column(api, add, move):
    b, a = add("b", "Proposal"), add("a", "Proposal")
    top, middle, bottom = add("x"), add("y"), add("z")
    move(top, "Proposal", a)
    assert api.cards("Proposal") == [top, a, b]
    move(middle, "Proposal", b)
    assert api.cards("Proposal") == [top, a, middle, b]
    move(bottom, "Proposal")
    assert api.cards("Proposal") == [top, a, middle, b, bottom]
    assert api.cards("New") == []


def test_moves_within_a_column(api, add, move):
    d, c, b, a = add("d"), add("c"), add("b"), add("a")
    move(a, "New", d)
    assert api.cards("New") == [b, c, a, d]
    move(d, "New", b)
    assert api.cards("New") == [d, b, c, a]
    move(b, "New")
    assert api.cards("New") == [d, c, a, b]


def test_many_quick_moves_keep_every_card_in_one_place(api, add, move):
    ids = [add(str(number)) for number in range(6)]
    for step in range(30):
        column = api.cards("New")
        move(column[step % 6], "New", column[(step * 5 + 1) % 6] if (step * 5 + 1) % 6 != step % 6 else None)
        assert sorted(api.cards("New")) == sorted(ids)


def test_the_move_returns_the_board_as_it_is_saved(api, add, move):
    a = add("a", value=500)
    assert move(a, "Negotiation") == api.get("/pipeline")


def test_a_move_above_a_card_that_has_left_the_column_is_rejected(client, add):
    a, b = add("a"), add("b", "Proposal")
    for wrong in (b, a, 99):
        response = client.post(f"/api/deals/{a}/move", json={"stage": "New", "before_id": wrong})
        assert response.status_code == 422
        assert response.json()["message"].startswith("The board has changed")


def test_a_stage_changed_elsewhere_goes_to_the_top(api, add):
    b, a = add("b", "Qualified"), add("a", "Qualified")
    moved = add("moved")
    api.patch(f"/deals/{moved}", stage="Qualified")
    assert api.cards("Qualified") == [moved, a, b]


def test_other_edits_keep_the_place(api, add):
    b, a = add("b"), add("a")
    api.patch(f"/deals/{b}", name="Renamed", stage="New")
    assert api.cards("New") == [a, b]


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_closed_deals_show_for_30_days(api, add, stage):
    add("31 days", stage, close_date=days(-31))
    shown = [add("30 days", stage, close_date=days(-30)), add("today", stage), add("later", stage, close_date=days(9))]
    assert sorted(api.cards(stage)) == sorted(shown)


def test_open_deals_always_show(api, add):
    old = add("old", close_date=days(-300))
    assert api.cards("New") == [old]


def test_hidden_cards_do_not_change_the_order_you_see(api, add, move):
    b = add("b", "Won")
    add("hidden 1", "Won", close_date=days(-90))
    a = add("a", "Won")
    add("hidden 2", "Won", close_date=days(-90))
    x, y, z = add("x"), add("y"), add("z")
    move(x, "Won", b)
    assert api.cards("Won") == [a, x, b]
    move(y, "Won", a)
    assert api.cards("Won") == [y, a, x, b]
    move(z, "Won")
    assert api.cards("Won") == [y, a, x, b, z]


def test_totals(api, add):
    add("a", value=1_000)
    add("b", value=505, probability=50)
    add("c", "Proposal", value=3_000)
    add("d", "Won", value=9_000)
    add("e", "Won", value=70_000, close_date=days(-31))
    add("f", "Lost", value=400)
    totals = {
        column["stage"]: (column["count"], column["value"], column["expected"])
        for column in api.get("/pipeline")["columns"]
    }
    assert totals == {
        "New": (2, 1_505, 352.5),
        "Qualified": (0, 0, 0),
        "Proposal": (1, 3_000, 1_500),
        "Negotiation": (0, 0, 0),
        "Won": (1, 9_000, 9_000),
        "Lost": (1, 400, 0),
    }
    assert list(totals) == ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
    assert api.get("/pipeline")["open"] == {"count": 3, "value": 4_505, "expected": 1_852.5}
