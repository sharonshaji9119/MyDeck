from datetime import datetime, timezone as dt_tz
from unittest import mock

from apps_sites.models import App, AppOpen
from inbox.models import InboxItem

URL = "/api/home/"
# Thursday 17 Dec 2026, 15:00 UTC -> week starts Monday 14 Dec.
NOW = datetime(2026, 12, 17, 15, 0, tzinfo=dt_tz.utc)
LAST_WEEK = datetime(2026, 12, 10, 9, 0, tzinfo=dt_tz.utc)
MONDAY = datetime(2026, 12, 14, 8, 0, tzinfo=dt_tz.utc)


def at(when, fn):
    with mock.patch("django.utils.timezone.now", return_value=when):
        return fn()


def test_summary_empty_account(api):
    data = at(NOW, lambda: api.get(URL).data)
    assert data["inbox_new"] == 0
    assert data["captured_this_week"] == 0
    assert data["apps_saved"] == 0
    assert data["app_opens_this_week"] == 0
    assert data["pinned_apps"] == []
    assert data["recent_inbox"] == []
    assert len(data["week"]) == 7


def test_week_starts_monday(api):
    week = at(NOW, lambda: api.get(URL).data["week"])
    assert week[0]["date"] == "2026-12-14"
    assert week[-1]["date"] == "2026-12-20"


def test_summary_counts(api, alice):
    at(LAST_WEEK, lambda: InboxItem.objects.create(owner=alice, text="old"))
    at(MONDAY, lambda: InboxItem.objects.create(owner=alice, text="mon"))
    at(NOW, lambda: InboxItem.objects.create(owner=alice, text="thu", status="sorted"))
    app = App.objects.create(owner=alice, name="Claude", pinned=True)
    App.objects.create(owner=alice, name="Gmail")
    at(LAST_WEEK, lambda: AppOpen.objects.create(owner=alice, app=app))
    at(MONDAY, lambda: AppOpen.objects.create(owner=alice, app=app))
    at(NOW, lambda: AppOpen.objects.create(owner=alice, app=app))

    data = at(NOW, lambda: api.get(URL).data)
    assert data["inbox_new"] == 2
    assert data["captured_this_week"] == 2
    assert data["apps_saved"] == 2
    assert data["app_opens_this_week"] == 2
    days = {d["date"]: d for d in data["week"]}
    assert days["2026-12-14"] == {"date": "2026-12-14", "captured": 1, "opens": 1, "done": 0}
    assert days["2026-12-17"] == {"date": "2026-12-17", "captured": 1, "opens": 1, "done": 0}
    assert [a["name"] for a in data["pinned_apps"]] == ["Claude"]
    assert [i["text"] for i in data["recent_inbox"]] == ["mon", "old"]


def test_summary_only_own_data(api, bob):
    InboxItem.objects.create(owner=bob, text="bob's")
    App.objects.create(owner=bob, name="Bob app", pinned=True)
    data = at(NOW, lambda: api.get(URL).data)
    assert data["inbox_new"] == 0
    assert data["apps_saved"] == 0
    assert data["pinned_apps"] == []


def test_week_follows_browser_time_zone(api, alice):
    # Monday 14 Dec, 02:00 in India is still Sunday 13 Dec, 20:30 in UTC.
    early_monday_india = datetime(2026, 12, 13, 20, 30, tzinfo=dt_tz.utc)
    at(early_monday_india, lambda: InboxItem.objects.create(owner=alice, text="early"))
    data = at(early_monday_india, lambda: api.get(URL, {"tz": "Asia/Kolkata"}).data)
    assert data["week"][0] == {"date": "2026-12-14", "captured": 1, "opens": 0, "done": 0}
    assert data["captured_this_week"] == 1


def test_bad_time_zone_falls_back(api):
    assert at(NOW, lambda: api.get(URL, {"tz": "Not/AZone"}).status_code) == 200


def test_summary_tasks_and_projects(api, alice, bob):
    from datetime import date

    from work.models import Project, Task

    p = Project.objects.create(owner=alice, name="MyDeck")
    Project.objects.create(owner=alice, name="Old", status="done")
    Project.objects.create(owner=bob, name="Bob's")
    Task.objects.create(owner=alice, title="today", due_date=date(2026, 12, 17), project=p)
    Task.objects.create(owner=alice, title="late", due_date=date(2026, 12, 16))
    Task.objects.create(owner=alice, title="later", due_date=date(2026, 12, 25))
    Task.objects.create(owner=alice, title="done", status="done", completed_at=MONDAY)
    data = at(NOW, lambda: api.get(URL).data)
    assert data["active_projects"] == 1
    assert data["tasks_due_today"] == 2
    assert data["tasks_done_this_week"] == 1
    assert [t["title"] for t in data["today_tasks"]] == ["late", "today"]
    assert [x["name"] for x in data["projects"]] == ["MyDeck"]
    assert data["projects"][0]["open_tasks"] == 1
    assert data["week"][0]["done"] == 1


def test_learning_counts(api, alice):
    from learning.models import LearningItem

    at(NOW, lambda: LearningItem.objects.create(owner=alice, title="new card", flashcard=True))
    LearningItem.objects.create(owner=alice, title="later", flashcard=True, next_review="2026-12-30")
    LearningItem.objects.create(owner=alice, title="note")
    data = at(NOW, lambda: api.get(URL).data)
    assert data["learning_items"] == 3
    assert data["cards_due"] == 1
    assert data["learning_streak"] == 1
