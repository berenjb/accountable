from conftest import days


def groups(api):
    return {
        name: [entry["description"] for entry in entries]
        for name, entries in api.get("/dashboard")["follow_ups"].items()
    }


def test_the_groups(api):
    dana = api.contact()
    for due in (8, 7, 1, 0, -1, -30):
        api.log(str(due), contact_id=dana, follow_up_date=days(due))
    api.log("no follow-up", contact_id=dana)
    assert groups(api) == {"overdue": ["-30", "-1"], "today": ["0"], "next": ["1", "7"]}


def test_later_ones_appear_once_they_are_within_the_week(api, set_now):
    api.log("later", contact_id=api.contact(), follow_up_date=days(8))
    assert groups(api)["next"] == []
    set_now(days=1)
    assert groups(api)["next"] == ["later"]


def test_done_and_not_done_again(api):
    id = api.log("call back", contact_id=api.contact(), follow_up_date=days(0))
    assert api.patch(f"/activities/{id}", done=True)["done"] is True
    assert groups(api)["today"] == []
    api.patch(f"/activities/{id}", done=False)
    assert groups(api)["today"] == ["call back"]


def test_a_new_date_reopens_a_finished_follow_up(api):
    id = api.log("call back", contact_id=api.contact(), follow_up_date=days(0))
    api.patch(f"/activities/{id}", done=True)
    # The edit form always sends the date, so the same date is no change
    assert api.patch(f"/activities/{id}", description="called", follow_up_date=days(0))["done"] is True
    assert api.patch(f"/activities/{id}", follow_up_date=days(3))["done"] is False
    assert groups(api)["next"] == ["called"]
    assert api.patch(f"/activities/{id}", follow_up_date=days(4), done=True)["done"] is True


def test_only_follow_ups_can_be_done(api):
    dana = api.contact()
    id = api.log(contact_id=dana, done=True)
    assert api.patch(f"/activities/{id}", done=True)["done"] is False
    id = api.log(contact_id=dana, follow_up_date=days(0), done=True)
    assert api.patch(f"/activities/{id}", follow_up_date=None)["done"] is False
