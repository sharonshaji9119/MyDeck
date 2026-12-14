from datetime import date, datetime, timezone as dt_tz
from unittest import mock

from work.models import Milestone, Project, Task

P = "/api/projects/"
T = "/api/tasks/"
M = "/api/milestones/"
NOW = datetime(2026, 12, 17, 10, 0, tzinfo=dt_tz.utc)  # Thursday


def project(api, **kw):
    res = api.post(P, {"name": "MyDeck", **kw}, format="json")
    assert res.status_code == 201, res.data
    return res.data


def task(api, **kw):
    res = api.post(T, {"title": "Do it", **kw}, format="json")
    assert res.status_code == 201, res.data
    return res.data


def test_create_project_with_links(api, alice):
    data = project(api, tech="React, Django", links=[{"label": "Repo", "url": "github.com/me/mydeck"}, {"url": ""}])
    assert data["status"] == "active"
    assert data["links"] == [{"label": "Repo", "url": "https://github.com/me/mydeck"}]
    assert Project.objects.get().owner == alice


def test_progress_is_capped(api):
    assert api.post(P, {"name": "X", "progress": 120}, format="json").status_code == 400


def test_project_task_counts_and_milestones(api):
    p = project(api)
    task(api, project=p["id"])
    task(api, project=p["id"], status="done")
    api.post(M, {"project": p["id"], "title": "Login works"}, format="json")
    data = api.get(f"{P}{p['id']}/").data
    assert data["open_tasks"] == 1
    assert data["total_tasks"] == 2
    assert [m["title"] for m in data["milestones"]] == ["Login works"]


def test_cannot_use_other_users_project(api, bob_api):
    bobs = project(bob_api)
    assert api.post(T, {"title": "x", "project": bobs["id"]}, format="json").status_code == 400
    assert api.post(M, {"title": "x", "project": bobs["id"]}, format="json").status_code == 400
    assert api.get(f"{P}{bobs['id']}/").status_code == 404


def test_deleting_project_keeps_tasks(api):
    p = project(api)
    task(api, project=p["id"])
    api.delete(f"{P}{p['id']}/")
    assert Task.objects.get().project is None
    assert Milestone.objects.count() == 0


def test_done_sets_and_clears_completed_at(api):
    t = task(api)
    done = api.patch(f"{T}{t['id']}/", {"status": "done"}, format="json").data
    assert done["completed_at"] is not None
    back = api.patch(f"{T}{t['id']}/", {"status": "todo"}, format="json").data
    assert back["completed_at"] is None


def test_repeating_task_makes_next_copy(api):
    t = task(api, due_date="2026-01-31", repeat="monthly")
    api.patch(f"{T}{t['id']}/", {"status": "done"}, format="json")
    copies = Task.objects.exclude(pk=t["id"])
    assert copies.count() == 1
    assert copies.get().due_date == date(2026, 2, 28)
    assert copies.get().status == "todo"
    # Saving the done task again must not make another copy.
    api.patch(f"{T}{t['id']}/", {"notes": "x"}, format="json")
    assert Task.objects.count() == 2


def test_repeat_needs_due_date(api):
    assert api.post(T, {"title": "x", "repeat": "daily"}, format="json").status_code == 400


def test_due_filters(api, alice):
    Task.objects.create(owner=alice, title="today", due_date=date(2026, 12, 17))
    Task.objects.create(owner=alice, title="overdue", due_date=date(2026, 12, 15))
    Task.objects.create(owner=alice, title="done late", due_date=date(2026, 12, 15), status="done", completed_at=NOW)
    Task.objects.create(owner=alice, title="sunday", due_date=date(2026, 12, 20))
    Task.objects.create(owner=alice, title="next week", due_date=date(2026, 12, 22))
    with mock.patch("django.utils.timezone.now", return_value=NOW):
        today = {t["title"] for t in api.get(T, {"due": "today"}).data}
        week = {t["title"] for t in api.get(T, {"due": "week"}).data}
        overdue = {t["title"] for t in api.get(T, {"due": "overdue"}).data}
    assert today == {"today", "overdue"}
    assert week == {"today", "overdue", "done late", "sunday"}
    assert overdue == {"overdue"}


def test_calendar_range_and_bad_dates(api, alice):
    Task.objects.create(owner=alice, title="dec", due_date=date(2026, 12, 5))
    Task.objects.create(owner=alice, title="jan", due_date=date(2027, 1, 5))
    assert [t["title"] for t in api.get(T, {"from": "2026-12-01", "to": "2026-12-31"}).data] == ["dec"]
    assert api.get(T, {"from": "nope"}).data == []


def test_other_user_cannot_touch_tasks(api, bob_api):
    t = task(api)
    assert bob_api.patch(f"{T}{t['id']}/", {"status": "done"}, format="json").status_code == 404
    assert bob_api.get(T).data == []


def test_upcoming_reminders(api, alice):
    from datetime import timedelta

    from django.utils import timezone

    from work.models import Task

    now = timezone.now()
    Task.objects.create(owner=alice, title="soon", remind_at=now + timedelta(hours=1))
    Task.objects.create(owner=alice, title="just passed", remind_at=now - timedelta(hours=1))
    Task.objects.create(owner=alice, title="done", remind_at=now + timedelta(hours=1), status="done")
    Task.objects.create(owner=alice, title="far", remind_at=now + timedelta(days=30))
    Task.objects.create(owner=alice, title="none")
    titles = [t["title"] for t in api.get("/api/tasks/", {"reminders": "upcoming"}).data]
    assert titles == ["just passed", "soon"]


def test_progress_follows_ticked_milestones_and_tasks(api):
    project = api.post("/api/projects/", {"name": "P", "progress": 35}, format="json").data
    url = f"/api/projects/{project['id']}/"
    assert (project["progress"], project["auto_progress"]) == (35, False)  # nothing to count yet
    first = api.post("/api/milestones/", {"project": project["id"], "title": "a"}, format="json").data
    api.post("/api/milestones/", {"project": project["id"], "title": "b"}, format="json")
    assert api.get(url).data["progress"] == 0
    api.patch(f"/api/milestones/{first['id']}/", {"done": True}, format="json")
    assert api.get(url).data["progress"] == 50
    task = api.post("/api/tasks/", {"title": "t", "project": project["id"]}, format="json").data
    assert api.get(url).data["progress"] == 33
    api.patch(f"/api/tasks/{task['id']}/", {"status": "done"}, format="json")
    data = api.get(url).data
    assert (data["progress"], data["auto_progress"], data["total_tasks"]) == (66, True, 1)
    assert api.get("/api/home/").data["projects"][0]["progress"] == 66
    assert api.get("/api/projects/").data[0]["progress"] == 66
