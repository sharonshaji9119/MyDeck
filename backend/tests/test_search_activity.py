from datetime import datetime, timedelta, timezone as dt_tz
from unittest import mock

from django.core.files.uploadedfile import SimpleUploadedFile

from apps_sites.models import App, AppOpen
from learning.models import LearningItem, ReviewLog
from work.models import Project, Task, TimeEntry

NOW = datetime(2026, 12, 17, 15, 0, tzinfo=dt_tz.utc)


def at(when, fn):
    with mock.patch("django.utils.timezone.now", return_value=when):
        return fn()


# ---- Search ----

def test_search_needs_words(api):
    assert api.get("/api/search/", {"q": "  "}).data == {"q": "", "total": 0, "groups": []}


def test_search_finds_across_areas(api, alice):
    Project.objects.create(owner=alice, name="Portfolio site", tech="Django")
    Task.objects.create(owner=alice, title="Deploy django app")
    App.objects.create(owner=alice, name="Docs", note="The Django documentation")
    api.post("/api/inbox/", {"kind": "note", "text": "learn django signals"}, format="json")
    api.post("/api/learning/", {"title": "ORM", "tags": ["django"]}, format="json")
    data = api.get("/api/search/", {"q": "django"}).data
    assert [g["kind"] for g in data["groups"]] == ["project", "task", "learning", "app", "inbox"]
    assert data["total"] == 5
    assert data["groups"][0]["items"][0]["to"] == f"/projects/{Project.objects.get().id}"


def test_search_all_words_must_match(api, alice):
    Task.objects.create(owner=alice, title="Call the bank")
    Task.objects.create(owner=alice, title="Call mum")
    data = api.get("/api/search/", {"q": "call bank"}).data
    assert [i["title"] for i in data["groups"][0]["items"]] == ["Call the bank"]


def test_search_reads_text_inside_files(api):
    upload = SimpleUploadedFile("notes.txt", b"intro\n" * 50 + b"The kubernetes pod lifecycle", content_type="text/plain")
    api.post("/api/learning/", {"kind": "document", "upload": upload}, format="multipart")
    item = api.get("/api/search/", {"q": "kubernetes"}).data["groups"][0]["items"][0]
    assert item["in_file"] is True
    assert "kubernetes" in item["snippet"]
    assert item["snippet"].startswith("…")


def test_search_is_private(api, bob):
    Task.objects.create(owner=bob, title="Bob secret plan")
    assert api.get("/api/search/", {"q": "secret"}).data["total"] == 0


# ---- Timer ----

def test_timer_start_stop(api, alice):
    p = Project.objects.create(owner=alice, name="MyDeck")
    q = Project.objects.create(owner=alice, name="Other")
    first = at(NOW, lambda: api.post("/api/time/start/", {"project": p.id}, format="json").data)
    assert first["ended_at"] is None
    at(NOW + timedelta(minutes=30), lambda: api.post("/api/time/start/", {"project": q.id}, format="json"))
    assert TimeEntry.objects.get(id=first["id"]).seconds == 1800
    running = at(NOW + timedelta(minutes=40), lambda: api.get("/api/time/running/").data)
    assert running["project_name"] == "Other"
    assert running["seconds"] == 600
    at(NOW + timedelta(minutes=45), lambda: api.post("/api/time/stop/"))
    assert at(NOW + timedelta(hours=2), lambda: api.get("/api/time/running/").data) is None


def test_timer_cannot_use_someone_elses_project(api, bob):
    other = Project.objects.create(owner=bob, name="Bob's")
    assert api.post("/api/time/start/", {"project": other.id}, format="json").status_code == 400


def test_manual_entry_end_after_start(api, alice):
    p = Project.objects.create(owner=alice, name="P")
    res = api.post("/api/time/", {"project": p.id, "started_at": "2026-12-17T10:00Z", "ended_at": "2026-12-17T09:00Z"}, format="json")
    assert res.status_code == 400


# ---- Activity ----

def test_activity_numbers(api, alice):
    p = Project.objects.create(owner=alice, name="MyDeck")
    app = App.objects.create(owner=alice, name="Claude", url="https://claude.ai")
    at(NOW, lambda: Task.objects.create(owner=alice, title="t", status="done", completed_at=NOW))
    at(NOW - timedelta(days=8), lambda: Task.objects.create(owner=alice, title="old", status="done", completed_at=NOW - timedelta(days=8)))
    TimeEntry.objects.create(owner=alice, project=p, started_at=NOW - timedelta(hours=2), ended_at=NOW - timedelta(hours=1))
    for _ in range(3):
        at(NOW, lambda: AppOpen.objects.create(owner=alice, app=app))
    item = at(NOW, lambda: LearningItem.objects.create(owner=alice, title="w"))
    at(NOW - timedelta(days=1), lambda: ReviewLog.objects.create(owner=alice, item=item, knew=True))
    at(NOW - timedelta(days=5), lambda: ReviewLog.objects.create(owner=alice, item=item, knew=True))

    data = at(NOW, lambda: api.get("/api/activity/", {"range": "7"}).data)
    assert data["range"] == 7
    assert data["from"] == "2026-12-11" and data["to"] == "2026-12-17"
    assert data["kpis"]["tasks_completed"] == {"value": 1, "previous": 1}
    assert data["kpis"]["focus_minutes"]["value"] == 60
    assert data["kpis"]["apps_opened"]["value"] == 3
    assert data["kpis"]["learning_added"]["value"] == 1
    assert len(data["daily"]) == 7
    assert data["daily"][-1]["tasks_completed"] == 1
    assert data["time_by_project"] == [{"id": p.id, "name": "MyDeck", "minutes": 60}]
    assert data["top_apps"] == [{"id": app.id, "name": "Claude", "url": "https://claude.ai", "opens": 3}]
    assert data["streak"] == {"current": 2, "best": 2}


def test_activity_bad_range_falls_back(api):
    assert api.get("/api/activity/", {"range": "999"}).data["range"] == 7
    assert len(api.get("/api/activity/", {"range": "90"}).data["daily"]) == 90


def test_activity_csv(api):
    res = api.get("/api/activity/export/", {"range": "30"})
    assert res["Content-Type"].startswith("text/csv")
    lines = res.content.decode().strip().splitlines()
    assert lines[0].startswith("Date,Tasks completed")
    assert len(lines) == 31
