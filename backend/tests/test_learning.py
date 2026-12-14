from datetime import date, datetime, timezone as dt_tz
from unittest import mock

from django.core.files.uploadedfile import SimpleUploadedFile

from learning.models import LearningItem, ReviewLog, Tag

L = "/api/learning/"
NOW = datetime(2026, 12, 17, 10, 0, tzinfo=dt_tz.utc)


def item(api, **kw):
    res = api.post(L, {"title": "Idempotent", "kind": "word", **kw}, format="json")
    assert res.status_code == 201, res.data
    return res.data


def test_word_is_a_flashcard_and_tags_are_tidy(api):
    data = item(api, body="Same result when repeated", tags=["#django", "Django", "  web  dev "])
    assert data["flashcard"] is True
    assert data["tags"] == ["django", "web dev"]
    assert Tag.objects.count() == 2


def test_note_is_not_a_flashcard_by_default(api):
    assert item(api, kind="note", title="Meeting notes")["flashcard"] is False


def test_link_gets_scheme_and_preview(api):
    data = item(api, kind="article", title="", url="realpython.com/django")
    assert data["url"] == "https://realpython.com/django"
    assert data["title"] == "https://realpython.com/django"
    assert data["preview_title"].startswith("Preview")


def test_title_required_without_file_or_link(api):
    assert api.post(L, {"kind": "note", "body": "x"}, format="json").status_code == 400


def test_upload_pdf_text_is_kept_for_search(api):
    upload = SimpleUploadedFile("notes.txt", b"Postgres full text search basics", content_type="text/plain")
    res = api.post(L, {"kind": "document", "upload": upload, "tags": ["db"]}, format="multipart")
    assert res.status_code == 201, res.data
    assert res.data["title"] == "notes.txt"
    assert res.data["file_url"] == f"/api/files/learning/{res.data['id']}/"
    assert res.data["tags"] == ["db"]
    assert "full text" in LearningItem.objects.get().file_text
    got = api.get(res.data["file_url"])
    assert got.status_code == 200
    assert b"".join(got.streaming_content) == b"Postgres full text search basics"
    assert got["X-Content-Type-Options"] == "nosniff"


def test_upload_over_20_mb_is_refused(api, settings):
    settings.MAX_UPLOAD_MB = 1
    big = SimpleUploadedFile("big.bin", b"x" * (1024 * 1024 + 1))
    res = api.post(L, {"kind": "document", "upload": big}, format="multipart")
    assert res.status_code == 400
    assert "too big" in str(res.data)


def test_html_upload_always_downloads(api):
    page = SimpleUploadedFile("page.html", b"<script>alert(1)</script>", content_type="text/html")
    data = api.post(L, {"kind": "document", "upload": page}, format="multipart").data
    got = api.get(data["file_url"])
    assert got["Content-Disposition"].startswith("attachment")


def test_other_user_cannot_download(api, bob_api):
    upload = SimpleUploadedFile("secret.txt", b"secret", content_type="text/plain")
    data = api.post(L, {"kind": "document", "upload": upload}, format="multipart").data
    assert bob_api.get(data["file_url"]).status_code == 404
    assert bob_api.get("/api/files/nope/1/").status_code == 404


def test_delete_removes_file(api, settings):
    upload = SimpleUploadedFile("a.txt", b"hello", content_type="text/plain")
    data = api.post(L, {"kind": "document", "upload": upload}, format="multipart").data
    path = LearningItem.objects.get().file.path
    api.delete(f"{L}{data['id']}/")
    import os

    assert not os.path.exists(path)


def test_filters(api):
    t = api.post("/api/topics/", {"name": "Django"}, format="json").data
    item(api, title="ORM", topic=t["id"], tags=["db"])
    item(api, title="CSS grid", kind="concept")
    assert [i["title"] for i in api.get(L, {"topic": t["id"]}).data] == ["ORM"]
    assert [i["title"] for i in api.get(L, {"topic": "none"}).data] == ["CSS grid"]
    assert [i["title"] for i in api.get(L, {"tag": "DB"}).data] == ["ORM"]
    assert [i["title"] for i in api.get(L, {"kind": "concept"}).data] == ["CSS grid"]
    assert [i["title"] for i in api.get(L, {"q": "grid"}).data] == ["CSS grid"]
    assert api.get("/api/topics/").data[0]["item_count"] == 1
    assert api.get("/api/tags/").data == [{"id": mock.ANY, "name": "db", "item_count": 1}]


def test_flashcard_review_moves_through_boxes(api):
    a = item(api, title="A")
    item(api, title="B")
    item(api, kind="note", title="not a card")
    with mock.patch("django.utils.timezone.now", return_value=NOW):
        due = [c["title"] for c in api.get(f"{L}review/").data]
        assert sorted(due) == ["A", "B"]
        knew = api.post(f"{L}{a['id']}/review/", {"knew": True}, format="json").data
        assert knew["box"] == 1
        assert knew["next_review"] == "2026-12-19"
        again = api.post(f"{L}{a['id']}/review/", {"knew": False}, format="json").data
        assert again["box"] == 0
        assert again["next_review"] == "2026-12-18"
        assert [c["title"] for c in api.get(f"{L}review/").data] == ["B"]
    assert ReviewLog.objects.count() == 2


def test_topics_are_private_and_unique(api, bob_api):
    assert api.post("/api/topics/", {"name": "Linux"}, format="json").status_code == 201
    assert api.post("/api/topics/", {"name": "linux"}, format="json").status_code == 400
    bobs = bob_api.post("/api/topics/", {"name": "Linux"}, format="json").data
    assert api.post(L, {"title": "x", "topic": bobs["id"]}, format="json").status_code == 400
    assert date.today()  # keep import used
