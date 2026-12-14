from django.core.files.uploadedfile import SimpleUploadedFile

from inbox.models import InboxItem


def test_capture_a_file(api):
    shot = SimpleUploadedFile("screen.png", b"\x89PNG fake", content_type="image/png")
    res = api.post("/api/inbox/", {"kind": "file", "upload": shot}, format="multipart")
    assert res.status_code == 201, res.data
    assert res.data["file_name"] == "screen.png"
    got = api.get(res.data["file_url"])
    assert got["Content-Disposition"].startswith("inline")


def test_voice_note_needs_a_file(api):
    res = api.post("/api/inbox/", {"kind": "voice", "text": "hi"}, format="multipart")
    assert res.status_code == 400


def test_capture_voice_note(api):
    clip = SimpleUploadedFile("voice.webm", b"webm", content_type="audio/webm")
    res = api.post("/api/inbox/", {"kind": "voice", "upload": clip}, format="multipart")
    assert res.status_code == 201
    assert InboxItem.objects.get().file_type == "audio/webm"
