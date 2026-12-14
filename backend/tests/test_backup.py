import io
import json
import zipfile
from datetime import datetime, timedelta, timezone as dt_tz

from django.core.files.uploadedfile import SimpleUploadedFile

from apps_sites.models import App, AppOpen, Folder
from inbox.models import InboxItem
from learning.models import LearningItem, Tag, Topic
from work.models import Milestone, Project, Task, TimeEntry

OLD = datetime(2026, 1, 5, 9, 0, tzinfo=dt_tz.utc)


def fill(api, alice):
    folder = Folder.objects.create(owner=alice, name="AI tools")
    app = App.objects.create(owner=alice, name="Claude", url="https://claude.ai", folder=folder, pinned=True)
    AppOpen.objects.create(owner=alice, app=app)
    project = Project.objects.create(owner=alice, name="MyDeck", links=[{"label": "Repo", "url": "https://github.com/x"}])
    Project.objects.filter(pk=project.pk).update(created_at=OLD)
    Milestone.objects.create(owner=alice, project=project, title="Login", done=True)
    Task.objects.create(owner=alice, title="Ship", project=project, due_date="2026-12-20", repeat="weekly")
    TimeEntry.objects.create(owner=alice, project=project, started_at=OLD, ended_at=OLD + timedelta(hours=1))
    topic = api.post("/api/topics/", {"name": "Django"}, format="json").data
    api.post("/api/learning/", {"title": "ORM", "tags": ["db", "django"], "topic": topic["id"]}, format="json")
    doc = SimpleUploadedFile("notes.txt", b"kubernetes notes", content_type="text/plain")
    api.post("/api/learning/", {"kind": "document", "upload": doc}, format="multipart")
    voice = SimpleUploadedFile("v.webm", b"webm", content_type="audio/webm")
    api.post("/api/inbox/", {"kind": "voice", "upload": voice}, format="multipart")
    alice.display_name = "Sam"
    alice.palette = "violet"
    alice.save()


def download(api):
    res = api.get("/api/backup/")
    assert res.status_code == 200
    assert res["Content-Disposition"].startswith('attachment; filename="mydeck-backup-')
    return b"".join(res.streaming_content)


def test_backup_has_everything(api, alice):
    fill(api, alice)
    zf = zipfile.ZipFile(io.BytesIO(download(api)))
    data = json.loads(zf.read("data.json"))
    assert data["format"] == "mydeck-backup"
    assert data["account"] == {"display_name": "Sam", "theme": "dark", "palette": "violet"}
    assert [a["name"] for a in data["apps"]] == ["Claude"]
    assert len(data["learning"]) == 2
    files = [n for n in zf.namelist() if n.startswith("files/")]
    assert len(files) == 2
    assert b"kubernetes notes" in [zf.read(n) for n in files]
    assert "password" not in json.dumps(data).lower()


def test_backup_is_private(api, bob_api, alice):
    fill(api, alice)
    data = json.loads(zipfile.ZipFile(io.BytesIO(download(bob_api))).read("data.json"))
    assert all(data[k] == [] for k in ("apps", "projects", "tasks", "learning", "inbox"))


def test_restore_into_another_account(api, bob_api, alice, bob):
    fill(api, alice)
    blob = download(api)
    res = bob_api.post("/api/backup/restore/", {"file": SimpleUploadedFile("b.zip", blob)}, format="multipart")
    assert res.status_code == 200, res.data
    assert res.data["mode"] == "add"
    task = Task.objects.get(owner=bob)
    assert task.project.owner == bob and task.project.name == "MyDeck"
    assert Project.objects.get(owner=bob).created_at == OLD
    app = App.objects.get(owner=bob)
    assert app.folder.owner == bob and app.pinned
    orm = LearningItem.objects.get(owner=bob, title="ORM")
    assert sorted(t.name for t in orm.tags.all()) == ["db", "django"]
    assert orm.topic.owner == bob
    doc = LearningItem.objects.get(owner=bob, kind="document")
    assert doc.file.read() == b"kubernetes notes"
    assert InboxItem.objects.get(owner=bob).file_type == "audio/webm"
    assert TimeEntry.objects.get(owner=bob).seconds == 3600
    bob.refresh_from_db()
    assert bob.palette == "violet"
    # alice is untouched
    assert Task.objects.filter(owner=alice).count() == 1


def test_restore_add_twice_reuses_names(api, alice):
    fill(api, alice)
    blob = download(api)
    api.post("/api/backup/restore/", {"file": SimpleUploadedFile("b.zip", blob)}, format="multipart")
    assert Folder.objects.filter(owner=alice).count() == 1
    assert Topic.objects.filter(owner=alice).count() == 1
    assert Tag.objects.filter(owner=alice).count() == 2
    assert Task.objects.filter(owner=alice).count() == 2


def test_restore_replace(api, alice):
    fill(api, alice)
    blob = download(api)
    Task.objects.create(owner=alice, title="made after the backup")
    res = api.post("/api/backup/restore/", {"file": SimpleUploadedFile("b.zip", blob), "mode": "replace"}, format="multipart")
    assert res.status_code == 200
    assert list(Task.objects.filter(owner=alice).values_list("title", flat=True)) == ["Ship"]
    assert LearningItem.objects.get(owner=alice, kind="document").file.read() == b"kubernetes notes"


def test_restore_rejects_other_files(api):
    bad = api.post("/api/backup/restore/", {"file": SimpleUploadedFile("x.zip", b"not a zip")}, format="multipart")
    assert bad.status_code == 400
    assert "isn't a MyDeck backup" in str(bad.data)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("data.json", json.dumps({"format": "mydeck-backup", "version": 99}))
    newer = api.post("/api/backup/restore/", {"file": SimpleUploadedFile("x.zip", buf.getvalue())}, format="multipart")
    assert "newer MyDeck" in str(newer.data)
    assert api.post("/api/backup/restore/", {}, format="multipart").status_code == 400


def test_failed_restore_changes_nothing(api, alice):
    fill(api, alice)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("data.json", json.dumps({"format": "mydeck-backup", "version": 1, "projects": [{"id": 1, "name": "x", "progress": "lots"}]}))
    res = api.post("/api/backup/restore/", {"file": SimpleUploadedFile("x.zip", buf.getvalue()), "mode": "replace"}, format="multipart")
    assert res.status_code == 400
    assert "Nothing was changed" in str(res.data)
    assert Task.objects.filter(owner=alice).count() == 1
    assert LearningItem.objects.get(owner=alice, kind="document").file.read() == b"kubernetes notes"
