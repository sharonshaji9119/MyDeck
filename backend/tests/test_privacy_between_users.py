"""Two people on one MyDeck: neither can see or touch the other's things."""

import io
import json
import zipfile
from datetime import timedelta

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone

WORD = "zebrasecret"


@pytest.fixture
def alices_things(api):
    def post(url, body, fmt="json"):
        res = api.post(url, body, format=fmt)
        assert res.status_code in (200, 201), (url, res.data)
        return res.data["id"]

    folder = post("/api/folders/", {"name": WORD})
    app = post("/api/apps/", {"name": WORD, "url": "example.com", "folder": folder, "pinned": True})
    api.post(f"/api/apps/{app}/open/")
    inbox = post("/api/inbox/", {"kind": "file", "title": WORD, "upload": SimpleUploadedFile(f"{WORD}.txt", WORD.encode())}, "multipart")
    project = post("/api/projects/", {"name": WORD})
    milestone = post("/api/milestones/", {"project": project, "title": WORD})
    task = post("/api/tasks/", {"title": WORD, "project": project, "due_date": timezone.localdate().isoformat(),
                                "remind_at": (timezone.now() + timedelta(days=1)).isoformat()})
    api.post("/api/time/start/", {"project": project}, format="json")
    topic = post("/api/topics/", {"name": WORD})
    learning = post("/api/learning/", {"kind": "word", "title": WORD, "body": WORD, "tags": [WORD], "topic": topic})
    doc = post("/api/learning/", {"kind": "document", "upload": SimpleUploadedFile("d.txt", WORD.encode())}, "multipart")
    return {"folders": folder, "apps": app, "inbox": inbox, "projects": project, "milestones": milestone,
            "tasks": task, "topics": topic, "learning": learning, "doc": doc}


LISTS = ["folders", "apps", "inbox", "projects", "milestones", "tasks", "topics", "learning", "tags", "time"]
OTHERS = ["/api/home/", "/api/search/?q=" + WORD, "/api/activity/", "/api/activity/export/",
          "/api/learning/review/", "/api/tasks/?reminders=upcoming", "/api/time/running/"]


def body(res):
    if res.streaming:
        return b"".join(res.streaming_content)
    return res.content


def test_lists_and_summaries_show_nothing_of_someone_else(alices_things, bob_api):
    for url in [f"/api/{name}/" for name in LISTS] + OTHERS:
        res = bob_api.get(url)
        assert res.status_code in (200, 204), url
        text = body(res).decode()
        # The search reply repeats what you searched for; it must find nothing.
        if "search" in url:
            assert json.loads(text)["total"] == 0, text
        else:
            assert WORD not in text, url


def test_the_owner_does_see_them(alices_things, api):
    assert api.get("/api/search/?q=" + WORD).data["total"] > 0


def test_guessing_ids_finds_nothing(alices_things, api, bob_api):
    ids = dict(alices_things)
    doc = ids.pop("doc")
    for name, pk in ids.items():
        url = f"/api/{name}/{pk}/"
        assert bob_api.patch(url, {"title": "mine now", "name": "mine now"}, format="json").status_code == 404, url
        assert bob_api.delete(url).status_code == 404, url
        assert api.patch(url, {}, format="json").status_code == 200, url
    assert bob_api.post(f"/api/apps/{ids['apps']}/open/").status_code == 404
    assert bob_api.post(f"/api/learning/{ids['learning']}/review/", {"knew": True}, format="json").status_code == 404
    assert bob_api.get(f"/api/files/inbox/{ids['inbox']}/").status_code == 404
    assert bob_api.get(f"/api/files/learning/{doc}/").status_code == 404


def test_cannot_attach_to_someone_elses_things(alices_things, bob_api):
    a = alices_things
    for url, data in [
        ("/api/apps/", {"name": "x", "url": "x.com", "folder": a["folders"]}),
        ("/api/tasks/", {"title": "x", "project": a["projects"]}),
        ("/api/milestones/", {"title": "x", "project": a["projects"]}),
        ("/api/learning/", {"title": "x", "topic": a["topics"]}),
        ("/api/time/start/", {"project": a["projects"]}),
    ]:
        assert bob_api.post(url, data, format="json").status_code == 400, url


def test_backup_holds_only_your_own(alices_things, bob_api):
    zf = zipfile.ZipFile(io.BytesIO(body(bob_api.get("/api/backup/"))))
    assert all(WORD not in zf.read(n).decode(errors="ignore") for n in zf.namelist())


def test_logged_out_sees_nothing(alices_things, client):
    for url in [f"/api/{name}/" for name in LISTS] + OTHERS + ["/api/backup/"]:
        assert client.get(url).status_code in (401, 403), url
